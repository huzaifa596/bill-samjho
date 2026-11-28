# Tariff data

`lesco-residential.json` will hold the current LESCO residential tariff (filled in during Phase 0).

Every number must have a source: the official document URL, its title and its date.
The test for correctness is that the tariff engine reproduces the real bills in `data/bills/` within a few rupees.
