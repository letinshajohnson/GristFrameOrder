# Notes

Frames are decoded and reduced to 16 by 16 RGB pixels. I compare squared pixel
differences, build several nearest-neighbor paths, and improve them by reversing
sections to reduce the total difference between adjacent frames. The supplied digit
example and a synthetic moving-ball example come out in order; I have not measured
accuracy on real videos.

This works best for smoothly changing scenes. Cuts, repeated frames, camera motion,
and small details can make visual similarity misleading. It cannot reliably determine
the direction of time: the path and its reverse have the same similarity score. I
break that tie by putting the darker endpoint first, which is not generally evidence
of chronological order. Comparing every pair also takes quadratic time and memory,
so very long videos may be slow or exceed the available memory.
