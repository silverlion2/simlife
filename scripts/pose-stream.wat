;; Rebuild from the repository root with WABT 1.0.37 on PATH
;;   node scripts/build-pose-stream.js --write
;; Omit --write to check equivalence. No compiler is needed to play or build.
;; One invocation per rigid range.  The host owns [M, pos, nor, restPos, restNor].
;; All addresses are byte offsets.  Each span after M has length stride.
;; Pair a point and its normal in one SIMD register, using double precision
;; in the same operation order as Art.articulate.  Translation only affects
;; lane zero.  In the other lane, adding -0 keeps the sign of a zero normal.
(module
  (import "rig" "memory" (memory 1 96))
  (func (export "place") (param $out i32) (param $end i32) (param $stride i32)
    (local $p i32) (local $n i32)
    (local $x v128) (local $y v128) (local $z v128) (local $pair v128)
    (local $x0 v128) (local $x1 v128) (local $x2 v128)
    (local $y0 v128) (local $y1 v128) (local $y2 v128)
    (local $z0 v128) (local $z1 v128) (local $z2 v128)
    (local $w0 v128) (local $w1 v128) (local $w2 v128)

    (local.set $x0 (v128.load64_splat (i32.const 0)))
    (local.set $x1 (v128.load64_splat (i32.const 8)))
    (local.set $x2 (v128.load64_splat (i32.const 16)))
    (local.set $y0 (v128.load64_splat (i32.const 32)))
    (local.set $y1 (v128.load64_splat (i32.const 40)))
    (local.set $y2 (v128.load64_splat (i32.const 48)))
    (local.set $z0 (v128.load64_splat (i32.const 64)))
    (local.set $z1 (v128.load64_splat (i32.const 72)))
    (local.set $z2 (v128.load64_splat (i32.const 80)))
    (local.set $w0 (v128.load64_lane 0 (i32.const 96) (v128.const f64x2 0 -0)))
    (local.set $w1 (v128.load64_lane 0 (i32.const 104) (v128.const f64x2 0 -0)))
    (local.set $w2 (v128.load64_lane 0 (i32.const 112) (v128.const f64x2 0 -0)))

    (local.set $p (i32.add (local.get $out) (i32.shl (local.get $stride) (i32.const 1))))
    (loop $vertices
      (local.set $n (i32.add (local.get $p) (local.get $stride)))
      (local.set $x
        (f64x2.promote_low_f32x4
          (v128.load32_lane offset=0 1 (local.get $n)
            (v128.load32_zero offset=0 (local.get $p)))))
      (local.set $y
        (f64x2.promote_low_f32x4
          (v128.load32_lane offset=4 1 (local.get $n)
            (v128.load32_zero offset=4 (local.get $p)))))
      (local.set $z
        (f64x2.promote_low_f32x4
          (v128.load32_lane offset=8 1 (local.get $n)
            (v128.load32_zero offset=8 (local.get $p)))))

      (local.set $pair
        (f32x4.demote_f64x2_zero
          (f64x2.add
            (f64x2.add
              (f64x2.add
                (f64x2.mul (local.get $x) (local.get $x0))
                (f64x2.mul (local.get $y) (local.get $y0)))
              (f64x2.mul (local.get $z) (local.get $z0)))
            (local.get $w0))))
      (v128.store32_lane offset=0 0 (local.get $out) (local.get $pair))
      (v128.store32_lane offset=0 1 (i32.add (local.get $out) (local.get $stride)) (local.get $pair))

      (local.set $pair
        (f32x4.demote_f64x2_zero
          (f64x2.add
            (f64x2.add
              (f64x2.add
                (f64x2.mul (local.get $x) (local.get $x1))
                (f64x2.mul (local.get $y) (local.get $y1)))
              (f64x2.mul (local.get $z) (local.get $z1)))
            (local.get $w1))))
      (v128.store32_lane offset=4 0 (local.get $out) (local.get $pair))
      (v128.store32_lane offset=4 1 (i32.add (local.get $out) (local.get $stride)) (local.get $pair))

      (local.set $pair
        (f32x4.demote_f64x2_zero
          (f64x2.add
            (f64x2.add
              (f64x2.add
                (f64x2.mul (local.get $x) (local.get $x2))
                (f64x2.mul (local.get $y) (local.get $y2)))
              (f64x2.mul (local.get $z) (local.get $z2)))
            (local.get $w2))))
      (v128.store32_lane offset=8 0 (local.get $out) (local.get $pair))
      (v128.store32_lane offset=8 1 (i32.add (local.get $out) (local.get $stride)) (local.get $pair))

      (local.set $p (i32.add (local.get $p) (i32.const 12)))
      (local.set $out (i32.add (local.get $out) (i32.const 12)))
      (br_if $vertices (i32.lt_u (local.get $out) (local.get $end))))))
