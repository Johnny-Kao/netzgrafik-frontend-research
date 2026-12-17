# #1618 — narrow search focus

Upstream baseline: `5c8b51e0c37debad45781f9d85e5e51a446887f8`.

The SBB search input is a flex item whose automatic minimum width prevents it from shrinking with the search container. The focus border follows the container, but the input and button overflow. Both Firefox and Chromium reproduce this.

The minimal verified patch is [1618.patch](1618.patch). It sets `min-width: 0` on `input[sbbInput]` in each of the two component stylesheets, with no HTML or TypeScript changes. Apply against the pinned upstream checkout, not the research branch's older source snapshot.

| Experiment | Overflow cases | Total |
|---|---:|---:|
| Baseline | 36 | 48 |
| Host shrink | 36 | 48 |
| Input shrink | 0 | 48 |
| Combined | 0 | 48 |
| Compiled source fix | 0 | 48 |

[Exploration GC](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50083157234): 192 measurements. At 1440px, search, input and button widths were identical with and without the minimal injected rule. Maximum baseline overflow: 160.5px.

[Compiled fix GC](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50084284627): 48 assertions groups across Firefox/Chromium, 1440/1024/800/534px, Node/Trainrun, blur/focus/query; zero overflow, zero unexpected focus failures, computed min-width 0px. Includes build, actual screenshots, and [artifact](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50084284627/artifacts/17129108568).

Scope: standalone demo on Linux runners. OSRD embedding, full search selection semantics and full upstream test suite not independently validated. At extreme narrow widths, the usable text input remains limited by available sidebar space. No upstream PR or staging fork changes. Candidate is ready for staging verification.
