#!/usr/bin/env python3
"""Pure-Python Lean 4 declaration extractor & verifier for OmniCAS templates.

Reads `<lean_root>/docs/formalization.manifest.json`, scans `<lean_root>/*.lean`
for exact line numbers, `/-- ... -/` docstrings, and declaration signatures,
enforces the sorry-guard (no `sorry` allowed in `certified` or `proved` items),
and writes/verifies `<lean_root>/docs/formalization.json`.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

DECL_KW = r"(theorem|lemma|def|structure|inductive|abbrev|instance)"
PREFIX = r"^(?:@\[[^\]]*\]\s*)?(?:private\s+|protected\s+)?(?:noncomputable\s+)?"
VALID_STATUSES = {"certified", "proved", "stated", "planned"}
VALID_KINDS = {"theorem", "lemma", "definition", "construction", "conjecture"}


def find_declaration(lines, full_name):
    parts = full_name.split(".")
    for start in range(len(parts)):
        candidate = re.escape(".".join(parts[start:]))
        pattern = re.compile(PREFIX + DECL_KW + r"\s+" + candidate + r"(?![\w.'])")
        for idx, line in enumerate(lines):
            m = pattern.match(line)
            if m:
                return idx, m.group(1)
    return None, None


def extract_docstring(lines, idx):
    cur = idx - 1
    while cur >= 0 and re.match(r"^(@\[|open\s|include\s|variable\s)", lines[cur].strip()):
        cur -= 1
    if cur < 0 or not lines[cur].rstrip().endswith("-/"):
        return ""
    end = cur
    while cur >= 0 and "/--" not in lines[cur]:
        cur -= 1
    if cur < 0:
        return ""
    block = "\n".join(lines[cur : end + 1]).strip()
    block = re.sub(r"^/--\s*", "", block)
    block = re.sub(r"\s*-/$", "", block)
    return block.strip()


def extract_statement_and_body(lines, idx, keyword):
    sig_lines, body_lines = [], []
    whole_block = keyword in ("structure", "inductive")
    in_body = False
    for offset, raw in enumerate(lines[idx:]):
        if offset > 0 and not raw.strip():
            break
        if offset > 0 and re.match(PREFIX + DECL_KW + r"\s+", raw):
            break
        body_lines.append(raw.rstrip())
        if not in_body:
            if whole_block or raw.lstrip().startswith("|"):
                sig_lines.append(raw.rstrip())
            elif ":=" in raw:
                head = raw.split(":=", 1)[0].rstrip()
                if head:
                    sig_lines.append(head)
                in_body = True
            else:
                sig_lines.append(raw.rstrip())
    has_sorry = bool(re.search(r"\bsorry\b", "\n".join(body_lines)))
    return "\n".join(sig_lines).strip(), has_sorry


def git_head(repo_root, default_branch="main"):
    try:
        out = subprocess.check_output(
            ["git", "-C", str(repo_root), "rev-parse", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        if out:
            return out
    except Exception:
        pass
    return default_branch


def build_export(lean_root: Path, pin_head: bool = False):
    repo_root = lean_root.parent
    manifest_path = lean_root / "docs" / "formalization.manifest.json"
    config_path = repo_root / "site.config.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    site_cfg = json.loads(config_path.read_text(encoding="utf-8")) if config_path.is_file() else {}
    toolchain_file = lean_root / "lean-toolchain"
    toolchain = (
        toolchain_file.read_text(encoding="utf-8").strip()
        if toolchain_file.is_file()
        else manifest.get("toolchain", "")
    )
    repo = site_cfg.get("repository", "OmniCAS/site")
    default_branch = site_cfg.get("lean", {}).get("defaultBranch", "main")

    errors = []
    group_ids = {g["id"] for g in manifest.get("groups", [])}
    counts = {k: 0 for k in ("certified", "proved", "stated", "planned")}
    exported_items = []

    for item in manifest.get("items", []):
        item_id = item["id"]
        status = item.get("status")
        kind = item.get("kind")
        if status not in VALID_STATUSES:
            errors.append(f"{item_id}: invalid status {status!r}")
        else:
            counts[status] += 1
        if kind not in VALID_KINDS:
            errors.append(f"{item_id}: invalid kind {kind!r}")
        if group_ids and item.get("group") not in group_ids:
            errors.append(f"{item_id}: unknown group {item.get('group')!r}")

        comp = item.get("comparator")
        if status == "certified":
            if not comp:
                errors.append(f"{item_id}: certified item must specify comparator config")
            elif not (lean_root / comp).is_file():
                errors.append(f"{item_id}: comparator file not found: lean/{comp}")

        decls = []
        has_sorry = False
        for entry in item.get("lean", []):
            rel = entry["file"]
            src = lean_root / rel
            if not src.is_file():
                errors.append(f"{item_id}: missing lean/{rel}")
                continue
            lines = src.read_text(encoding="utf-8").splitlines()
            idx, kw = find_declaration(lines, entry["name"])
            if idx is None:
                errors.append(f"{item_id}: declaration {entry['name']} not found in lean/{rel}")
                continue
            doc = extract_docstring(lines, idx)
            stmt, entry_sorry = extract_statement_and_body(lines, idx, kw)
            if entry_sorry:
                has_sorry = True
            decls.append({
                "name": entry["name"],
                "file": rel,
                "role": entry.get("role", kw),
                "keyword": kw,
                "line": idx + 1,
                "docstring": doc,
                "statement": stmt,
                "hasSorry": entry_sorry,
            })

        if has_sorry and status in ("certified", "proved"):
            errors.append(f"{item_id}: marked {status!r} but Lean source contains `sorry`")

        exported_items.append({
            "id": item_id,
            "group": item.get("group", ""),
            "kind": kind,
            "status": status,
            "paperRef": item.get("paperRef", ""),
            "titleZh": item["titleZh"],
            "titleEn": item["titleEn"],
            "summaryZh": item["summaryZh"],
            "summaryEn": item["summaryEn"],
            "comparator": comp or "",
            "linkedTargets": item.get("linkedTargets", []),
            "lean": decls,
        })

    if errors:
        for err in errors:
            print(f"[formalization error] {err}", file=sys.stderr)
        sys.exit(1)

    return {
        "schemaVersion": 1,
        "repository": repo,
        "leanDir": "lean",
        # A committed file cannot contain the hash of its own commit: pinning HEAD at export time always
        # points one commit behind (wrong line anchors) and dirties the tree after every commit.
        # Default to the branch name; pass --pin-head for a release build made from a clean checkout.
        "ref": git_head(repo_root, default_branch) if pin_head else default_branch,
        "toolchain": toolchain,
        "summary": counts,
        "groups": manifest.get("groups", []),
        "items": exported_items,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify without writing")
    parser.add_argument("--lean-root", default="", help="Path to lean/ directory")
    parser.add_argument("--pin-head", action="store_true", help="Write the current git HEAD as ref instead of the default branch")
    args = parser.parse_args()

    lean_root = Path(args.lean_root).resolve() if args.lean_root else Path(__file__).resolve().parent.parent
    output = lean_root / "docs" / "formalization.json"
    payload = build_export(lean_root, pin_head=args.pin_head)
    rendered = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"

    if args.check:
        if not output.is_file():
            print(f"[formalization error] {output} missing; run export first", file=sys.stderr)
            sys.exit(1)
        existing = json.loads(output.read_text(encoding="utf-8"))
        if {**existing, "ref": ""} != {**payload, "ref": ""}:
            print("[formalization error] lean/docs/formalization.json is out of date", file=sys.stderr)
            sys.exit(1)
        s = payload["summary"]
        print(f"Lean check passed: {len(payload['items'])} items (certified={s['certified']}, proved={s['proved']}, stated={s['stated']}, planned={s['planned']}).")
        return

    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(rendered, encoding="utf-8")
    print(f"Exported {len(payload['items'])} Lean items -> {output}")


if __name__ == "__main__":
    main()
