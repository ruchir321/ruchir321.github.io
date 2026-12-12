---
issueNumber: 1
title: "Three Pulses, One Commute: Why Toronto's Surface Transit Absorbs the Wait"
description: 'An interactive 3-track Monday to Sunday audio-visual breakdown of 189,335 TTC delay records from January 2025 through October 2026, separating zero-minute logs, trauma exclusions, and route diversions.'
publishedAt: 2026-12-12
draft: false
tags: ['ttc', 'toronto', 'transit', 'open-data', 'sonification']
readingTime: '6 min read'
dataWindow: '2025-01-01 to 2026-10-31 (22 months)'
dataJsonUrl: '/data/civic-heartbeat/issue-01-ttc.json'
instrument: 'ttc-heartbeat'
---

## Opening signal

Ask a Toronto office what broke the morning commute, and the first story is almost always Line 1 holding at Bloor-Yonge or a signal fault on Line 2. Stand at a curb along Lawrence West, Markham Road, or King Street for a week, and you live on a different schedule.

From January 1, 2025 through October 31, 2026, the TTC published 189,335 delay log rows across subways, streetcars, and buses. After stripping zero-minute entries, removing trauma and emergency records, and separating long route diversions into their own ledger, 103,880 standard operational delays remain, totalling 1,562,087 minutes (1,084.8 days).

Nearly two-thirds of subway rows (65.9%) log zero minutes of delay. Surface buses and streetcars absorb the vast majority of logged operational delay time, and each mode beats to a different weekly clock: subways hit their single highest hourly slot on Sunday at 08:00, streetcars peak on Saturday at 16:00, and buses crest on Wednesday at 17:00.

## How to listen to the heartbeat

The instrument above folds 22 months of operational delays into one 168-hour Monday to Sunday loop, mapping each hour to a beat across three tracks.

- Subway plays as crisp metallic clicks. Zero-minute rows stay silent and appear as hollow baseline marks, letting real delays register during weekday 06:00 pull-outs and Sunday's 08:00 opening hour.
- Streetcar plays as resonant rail chimes that hold steady midweek and thicken across Friday afternoon into a weekend cluster peaking Saturday at 16:00.
- Bus plays as a low wood-bass pulse carrying the heaviest weekday afternoon load, cresting Wednesday at 17:00. When `no_operator_available` incidents (`TFCNO` and `MFESA`) cluster, the bus track drops silent skipped beats for missing vehicles.

Playback starts muted by default. Use `Solo` and `Mute` to isolate any mode, and toggle `Exclude Diversions` to keep corridor detours separate from standard operational delays. Every weekly pattern also reads clearly without sound on the canvas, in the reduced-motion static view, and in the tables below.

Audio disclosure: All sounds in this instrument are deterministically synthesized in your browser with the Web Audio API from aggregated TTC delay records. No field recordings or AI-generated audio are used.

## Three verifiable findings

Comparing all three modes requires splitting raw rows into four buckets: zero-minute entries, excluded trauma and emergency records, separated route diversions, and standard operational delays (`2025-01-01` to `2026-10-31`, zero extrapolation).

| Mode      | Logged rows | Zero-min rows (%) | Nonzero rows | Excluded trauma/emerg. | Separated diversions (count / med / mean) | Operational delays (count / med / mean / total min) |
| --------- | ----------- | ----------------- | ------------ | ---------------------- | ----------------------------------------- | --------------------------------------------------- |
| Subway    | 50,682      | 33,386 (65.9%)    | 17,296       | 6,714                  | 0                                         | 10,582 / 4.0m / 7.57m / 80,113m                     |
| Streetcar | 25,882      | 5,792 (22.4%)     | 20,090       | 4,254                  | 2,659 / 27.0m / 48.56m                    | 13,177 / 10.0m / 18.29m / 241,037m                  |
| Bus       | 112,771     | 14,557 (12.9%)    | 98,214       | 10,352                 | 7,741 / 71.0m / 130.16m                   | 80,121 / 12.0m / 15.49m / 1,240,937m                |

### 1. Two-thirds of subway rows log zero minutes

Counting raw rows distorts subway reliability: 33,386 of 50,682 rows (65.9%) record `Min Delay = 0`. Once zero-minute entries and 6,714 excluded trauma, injury, and emergency rows are set aside, subways logged 10,582 operational delays totalling 80,113 minutes (55.63 days), with a 4.0-minute median and 7.57-minute mean.

Line 1 Yonge-University logs 5,356 incidents and 40,656 minutes (median 5.0m, mean 7.59m), ahead of Line 2 Bloor-Danforth at 4,655 incidents and 35,002 minutes (median 4.0m, mean 7.52m) and Line 4 Sheppard at 570 incidents and 4,441 minutes. Train door monitoring (`PUOPO`, 1,197 incidents, 5,794 minutes) tops operational causes, ahead of `SUO` (`SECURITY OTHER`, 813) and `MUSAN` (`UNSANITARY VEHICLE`, 805).

On the weekly grid, subway delays cluster around morning pull-outs: weekday 06:00 slots run 154 to 188 incidents each, and the week's highest hour hits Sunday at 08:00 (220 incidents, 1,874 minutes) as Sunday service opens. Winter weather drives the sharpest tail: January 2026 logged 661 operational delays and 9,796 minutes (mean 14.82m against a 5.0m median).

### 2. Streetcars invert the weekday commute

Streetcars logged half as many raw rows as subways (25,882 versus 50,682), yet their 13,177 operational delays total 241,037 minutes (167.39 days), three times the subway total, with a 10.0-minute median and 18.29-minute mean.

Downtown trunks carry the weight: `504 King` leads with 2,338 delays and 44,232 minutes, followed by `501 Queen` (2,174 / 40,345m), `506 Carlton` (1,727 / 35,529m, mean 20.57m), and `505 Dundas` (1,595 / 31,266m). By count, `MTSAN` (`UNSANITARY VEHICLE`, 2,455 incidents) leads, while `MTAFR` (`AUTO FOUL RAIL`, 1,267 incidents, 42,863 minutes, median 16.0m, mean 33.83m) imposes the largest operational minute toll when vehicles block tracks.

Streetcars flip the weekly rhythm. Daily operational counts run 1,770 to 1,854 from Monday through Thursday, climb to 2,005 on Friday, and top the week on Saturday at 2,129. The busiest hour lands Saturday at 16:00 (131 incidents, 2,018 minutes), ahead of Saturday at 14:00 (129) and Friday at 16:00 (123).

### 3. Surface buses carry the heaviest load, while operator shortages ease

Buses logged 80,121 operational delays totalling 1,240,937 minutes (861.76 days), with a 12.0-minute median and 15.49-minute mean, peaking Wednesday at 17:00 (975 incidents, 14,532 minutes) and staying high across Thursday and Friday afternoons.

Service scale gives needed context. In the current TTC GTFS schedule snapshot (`2026-12-20` to `2027-01-02`, kept distinct from historical 22-month denominators), buses run 203 routes and 206,637 weekly trips, compared with 18 streetcar routes (33,395 trips) and 3 subway lines (12,510 trips). Across that network, `52 Lawrence West` leads operational bus delays (1,967 incidents, 37,874 minutes, median 20.0m), ahead of `102 Markham Road` (1,800 / 28,605m), `32 Eglinton West` (1,662 / 20,690m), and `29 Dufferin` (1,443 / 18,602m).

Two structural drains sit inside bus operations. `MFSH` (`USED AS SHUTTLE BUS`) logs 8,387 incidents and 108,771 minutes (median 10.0m) as buses pull off routes to cover rail outages. Operator shortages (`TFCNO` at 9,479 plus `MFESA` at 288) add 9,767 operational bus delays (12.19%), totalling 144,063 minutes (100.04 days, median 12.0m) and peaking Saturday at 17:00 (249 incidents).

Monthly averages across 2025 (12 months) and 2026 YTD (10 months) show staffing pressure easing: `no_operator_available` bus incidents fell from 518.0 per month in 2025 (6,216) to 355.1 per month in 2026 YTD (3,551). Overall operational bus and streetcar monthly rates also declined, while subway monthly counts rose even as the subway median dropped from 5.0m to 4.0m.

| Metric                       | 2025 (12 mo)                     | 2025 avg/mo | 2026 YTD (10 mo)                 | 2026 YTD avg/mo |
| ---------------------------- | -------------------------------- | ----------- | -------------------------------- | --------------- |
| Subway operational delays    | 5,532 (med 5.0m / mean 7.58m)    | 461.0/mo    | 5,050 (med 4.0m / mean 7.57m)    | 505.0/mo        |
| Streetcar operational delays | 7,612 (med 10.0m / mean 18.89m)  | 634.3/mo    | 5,565 (med 10.0m / mean 17.47m)  | 556.5/mo        |
| Bus operational delays       | 45,430 (med 12.0m / mean 15.08m) | 3,785.8/mo  | 34,691 (med 13.0m / mean 16.02m) | 3,469.1/mo      |
| Bus no operator available    | 6,216 (med 12.0m / mean 14.78m)  | 518.0/mo    | 3,551 (med 12.0m / mean 14.70m)  | 355.1/mo        |

## Where naive math breaks

Raw TTC delay CSVs break naive sums in three ways.

1. Zero-minute log inflation. Across all modes, 53,735 rows (28.38%) record `Min Delay = 0` with no service gap: 33,386 subway (65.9%), 5,792 streetcar (22.4%), and 14,557 bus (12.9%). Counting raw rows inflates subway counts far above real disruptions.
2. Excluded trauma and emergency rows. Exactly 21,320 nonzero rows totalling 315,586 minutes (6,714 subway, 4,254 streetcar, 10,352 bus) cover track-level emergencies, customer or employee injuries, medical aid calls, disorderly patrons, assaults, police investigations, and emergency alarms. These rows are removed from operational totals and never sonified.
3. Separated route diversions. Exactly 10,400 rows totalling 1,136,688 minutes record detours (`MFDV` and `MTDV`): 7,741 bus diversions (1,007,573 minutes, median 71.0m, mean 130.16m, 41.47% of nonzero bus minutes) and 2,659 streetcar diversions (129,115 minutes, median 27.0m, mean 48.56m, 28.52% of nonzero streetcar minutes). Diversion logs measure route detour duration, which is distinct from individual passenger wait time.

Outliers up to 999 minutes pull means above typical rider experience, so every summary pairs medians with means. Because 2026 ends on October 31, year-over-year comparisons use monthly averages with zero extrapolation, and GTFS schedule counts (`2026-12-20` to `2027-01-02`) remain scale context outside historical denominators.

## Open data receipts

If surface buses and streetcars absorb most of Toronto's operational delay minutes while subway holds dominate daily conversation, how should the city weigh surface transit priority and operator staffing alongside long-term rail expansion?

Pulled `2026-12-12T15:44:23Z` covering `2025-01-01` to `2026-10-31`, reproduced via `tothedata-open-data-lab` (`pipelines/issue01_ttc_heartbeat/build_ttc_heartbeat.py`, `findings/issue01_ttc_heartbeat.json`, `findings/issue01_ttc_heartbeat.md`).

| CKAN dataset slug          | Resource                                | Resource ID                            | Last modified                |
| -------------------------- | --------------------------------------- | -------------------------------------- | ---------------------------- |
| `ttc-subway-delay-data`    | TTC Subway Delay Data since 2025.csv    | `0b6e5c52-e993-46d6-8d74-8602ee224457` | `2026-11-23T20:02:35.015801` |
| `ttc-subway-delay-data`    | Code Descriptions.csv                   | `b2d8f5e0-0997-46b5-8abd-caa685a0290b` | `2025-04-07T19:22:45.345293` |
| `ttc-streetcar-delay-data` | TTC Streetcar Delay Data since 2025.csv | `cf2fdd12-6f0e-4644-aae7-0bbfc31df031` | `2026-11-23T20:02:48.893739` |
| `ttc-streetcar-delay-data` | Code Descriptions.csv                   | `06d13be4-a8b7-4365-ac68-2169de8e0630` | `2025-04-07T19:22:11.131875` |
| `ttc-bus-delay-data`       | TTC Bus Delay Data since 2025.csv       | `b5725365-9252-4bfe-b6f4-cda7ddf74341` | `2026-11-23T20:03:09.910027` |
| `ttc-bus-delay-data`       | Code Descriptions.csv                   | `874ae66c-9f6f-443f-91e0-1d37d416e0d8` | `2025-04-07T19:21:37.400182` |
| `ttc-routes-and-schedules` | TTC Routes and Schedules Data (GTFS)    | `cfb6b2b8-6191-41e3-bda1-b175c51148cb` | `2026-12-11T13:38:54`        |

Contains information licensed under the [Open Government Licence - Toronto](https://open.toronto.ca/open-data-license/).

Toronto Civic Heartbeat is an independent civic data publication by Ruchir Attri. It is not affiliated with, endorsed by, or sponsored by the City of Toronto or the Toronto Transit Commission (TTC).

Audio disclosure: All sounds in this instrument are deterministically synthesized in your browser with the Web Audio API from aggregated TTC delay records. No field recordings or AI-generated audio are used.

Short visual cuts occasionally archived at @TOtheData.
