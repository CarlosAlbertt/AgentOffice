/** ?perf in the URL shows frame rate and draw calls (see PerfProbe). */
export const perfEnabled = () => new URLSearchParams(window.location.search).has('perf')
