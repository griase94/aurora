<!--
	An axis-less area sparkline that fills its box: the line and a fading area
	in the income green, rose when the last value is negative. The round end
	point is an HTML overlay, so it never stretches with the drawing. A
	docs-local stand-in for an application's mini chart; kit tokens only.
-->
<script lang="ts">
	let { series, height = 120, label }: { series: number[]; height?: number; label?: string } = $props();

	const W = 300;
	const H = 110;
	const PAD = { l: 4, r: 4, t: 12, b: 10 };
	const r2 = (n: number) => Math.round(n * 100) / 100;

	const geom = $derived.by(() => {
		const lo = Math.min(...series);
		const span = Math.max(...series) - lo || 1;
		const n = series.length;
		const pts = series.map((v, i): [number, number] => [
			PAD.l + (i / (n - 1 || 1)) * (W - PAD.l - PAD.r),
			PAD.t + (1 - (v - lo) / span) * (H - PAD.t - PAD.b)
		]);
		const base = H - PAD.b;
		const first = pts[0] ?? [PAD.l, base];
		const last = pts[n - 1] ?? [PAD.l, base];
		const line = 'M' + pts.map((p) => `${r2(p[0])},${r2(p[1])}`).join(' L');
		const area = `${line} L${r2(last[0])},${r2(base)} L${r2(first[0])},${r2(base)} Z`;
		return { line, area, x: (last[0] / W) * 100, y: (last[1] / H) * 100 };
	});
	const hue = $derived((series[series.length - 1] ?? 0) < 0 ? 'var(--sev-critical)' : 'var(--type-einnahme)');
	const uid = $props.id();
	const gid = `stand-in-spark-${uid}`;
</script>

<div data-slot="mini-sparkline" class="relative" style:height="{height}px">
	<svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" class="block size-full overflow-visible" role="img" aria-label={label ?? 'Verlauf'}>
		<defs>
			<linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" style:stop-color={hue} stop-opacity="0.2" />
				<stop offset="1" style:stop-color={hue} stop-opacity="0" />
			</linearGradient>
		</defs>
		<path d={geom.area} fill="url(#{gid})" />
		<path d={geom.line} fill="none" style:stroke={hue} stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
	</svg>
	<span
		class="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 forced-color-adjust-none"
		style:left="{geom.x}%"
		style:top="{geom.y}%"
		style:border-color="var(--card)"
		style:background-color={hue}
	></span>
</div>
