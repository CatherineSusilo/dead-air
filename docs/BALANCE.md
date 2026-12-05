# Balance

Bot results from `npm run sim`. Bots are stand-ins, not playtesters.

## M1

500 seeds, full shift, normal.

| bot | win rate | target | median death (s) | mean score |
|---|---|---|---|---|
| novice | 11.0% | 10.0%–25.0% ok | 782 | 10826 |
| competent | 68.8% | 55.0%–70.0% ok | 925 | 17068 |
| oracle | 99.0% | 90.0%–100.0% ok | 1079 | 22175 |

**novice**
- deaths: dead air (knocker) 37.8%, visitor 26.1%, breather 18.4%, dead air (mimic) 16.4%, dead air (crawler) 1.3%
- mean fidelity at each hour: 1 AM 94, 2 AM 86, 3 AM 62, 4 AM 45, 5 AM 31, 6 AM 23
- duel 1 36.2%, duel 2 27.0%

**competent**
- deaths: breather 39.7%, visitor 39.7%, powerout 12.2%, dead air (mimic) 3.8%, dead air (knocker) 3.8%, dead air (crawler) 0.6%
- mean fidelity at each hour: 1 AM 97, 2 AM 94, 3 AM 91, 4 AM 86, 5 AM 70, 6 AM 60
- duel 1 59.0% (ok), duel 2 46.1% (ok)

**oracle**
- deaths: powerout 100.0%
- mean fidelity at each hour: 1 AM 97, 2 AM 94, 3 AM 97, 4 AM 95, 5 AM 98, 6 AM 96
- duel 1 96.0%, duel 2 88.0%
