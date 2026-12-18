# Fast 32-thread Base.Threads SIMD 2D-Shor QFT Discrete Logarithm Simulator (zero heavy package load for <0.8s cold start)
using LinearAlgebra
using Random

function fft1d!(a::AbstractVector{ComplexF64})
    n = length(a)
    n <= 1 && return a
    j = 1
    for i in 1:n
        if i < j
            a[i], a[j] = a[j], a[i]
        end
        bit = n >> 1
        while bit >= 1 && j > bit
            j -= bit
            bit >>= 1
        end
        j += bit
    end
    len = 2
    while len <= n
        ang = -2.0 * pi / len
        wlen = ComplexF64(cos(ang), sin(ang))
        half = len >> 1
        for i in 1:len:n
            w = ComplexF64(1.0, 0.0)
            for k in 0:(half - 1)
                u = a[i + k]
                v = a[i + k + half] * w
                a[i + k] = u + v
                a[i + k + half] = u - v
                w *= wlen
            end
        end
        len <<= 1
    end
    inv_s = 1.0 / sqrt(Float64(n))
    @inbounds for i in 1:n
        a[i] *= inv_s
    end
    return a
end

function run_shor_2d(g::Int64, h::Int64, p::Int64, ord_g::Int64, Q::Int64, seed::Int64)
    t0 = time()
    g_pows = Vector{Int64}(undef, Q)
    h_pows = Vector{Int64}(undef, Q)
    g_pows[1] = 1
    h_pows[1] = 1
    for i in 2:Q
        g_pows[i] = (g_pows[i - 1] * g) % p
        h_pows[i] = (h_pows[i - 1] * h) % p
    end

    rng = MersenneTwister(seed)
    u_pick = rand(rng, 0:(Q - 1))
    v_pick = rand(rng, 0:(Q - 1))
    measured_val = (g_pows[u_pick + 1] * h_pows[v_pick + 1]) % p

    grid = zeros(ComplexF64, Q, Q)
    counts = Threads.Atomic{Int}(0)
    Threads.@threads for v in 1:Q
        hv = h_pows[v]
        local_c = 0
        @inbounds for u in 1:Q
            if (g_pows[u] * hv) % p == measured_val
                grid[u, v] = ComplexF64(1.0, 0.0)
                local_c += 1
            end
        end
        Threads.atomic_add!(counts, local_c)
    end

    total_pts = max(1, counts[])
    norm = 1.0 / sqrt(Float64(total_pts))
    Threads.@threads for v in 1:Q
        @inbounds for u in 1:Q
            grid[u, v] *= norm
        end
        fft1d!(view(grid, :, v))
    end

    # Transpose & FFT second axis in parallel
    grid_t = permutedims(grid)
    Threads.@threads for u in 1:Q
        fft1d!(view(grid_t, :, u))
    end

    # Collect top 16 interference peaks (k1, k2)
    peaks = Vector{Tuple{Float64, Int, Int}}()
    for k1 in 0:(Q - 1)
        for k2 in 0:(Q - 1)
            z = grid_t[k2 + 1, k1 + 1]
            pr = abs2(z)
            if pr > 1e-8
                push!(peaks, (pr, k1, k2))
            end
        end
    end
    sort!(peaks; by = x -> -x[1])
    top_n = min(length(peaks), 16)
    elapsed = time() - t0

    print("{\"Q\":", Q, ",\"threads\":", Threads.nthreads(), ",\"measured_coset\":", measured_val, ",\"coset_size\":", total_pts, ",\"julia_seconds\":", elapsed, ",\"peaks\":[")
    for idx in 1:top_n
        pr, k1, k2 = peaks[idx]
        idx > 1 && print(",")
        print("[", k1, ",", k2, ",", pr, "]")
    end
    println("]}")
end

function main()
    g = parse(Int64, ARGS[1])
    h = parse(Int64, ARGS[2])
    p = parse(Int64, ARGS[3])
    ord_g = parse(Int64, ARGS[4])
    Q = parse(Int64, ARGS[5])
    seed = parse(Int64, ARGS[6])
    run_shor_2d(g, h, p, ord_g, Q, seed)
end

main()
