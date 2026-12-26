# How to work on this project

## Persuasion style (applies to everything: site, videos, copy, pitches)
The owner wants every piece of work to make the viewer/customer FEEL the gap:
- Start from the pain they live today, concretely (a scene they recognise: the waiter who couldn't answer, the rush that fell apart, the manager drowning in paper).
- Make the cost of NOT having it explicit: what they lose every day/month without it (guests, sales, money, time, staff turnover). The viewer should feel "something is wrong if I don't have this".
- Then show the product as the obvious fix, with real screens, and end with the outcome they want and a clear next step.
- Loss framing ("you are losing X") beats gain framing ("you could get X"). Use it, but stay honest: no invented statistics, no fake testimonials, no dark patterns.
- Keep it short and punchy (managers have no time): one idea per beat, big text, real numbers from the product.

## One look for every video
- Full motion graphics with the series' own characters, the manager and captain Mohamed (`video/cinema/src/week/`, `SERIES_GM` and `SERIES_CAPTAIN`). No painted or AI-made pictures, no other characters, no change of style between videos.
- Tell a story, not tips: open on a shocking moment with no introduction. A story called true must be true, with its sources in `video/series/`.

## Restaurant roles in videos and copy
- The captain (الكابتن) is the one who talks to the guest and takes the order, never the waiter (الويتر). Use the captain in every guest-facing scene, question or line.

## Communication
- Reply to the owner in short Egyptian Arabic, only about what was asked.

## Before building anything new: discuss first, release in stages
- Before starting ANY new request, discuss it with the owner first: what it does, whether it is worth it, and the best way.
- Also say plainly when a feature should NOT ship now: the owner releases features one by one (like big companies do)
  so each release can get its own marketing video. Suggest holding it, or building it hidden, so there is always
  something new to announce.
- Fixes to something already delivered (bugs, tweaks the owner asked for) can go ahead after a short note.
