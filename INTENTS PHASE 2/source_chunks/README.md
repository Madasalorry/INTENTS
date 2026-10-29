# Source Archive Reassembly

The full source archive is split into base64 chunks in this folder.

To reassemble:

```bash
cat chunk_*.b64 | base64 -d > ../INTENTS_PHASE_2_source.tar.gz
tar -xzf ../INTENTS_PHASE_2_source.tar.gz
```

Chunks are named `chunk_aa.b64` through `chunk_aj.b64` (10 parts).

The archive contains the complete remaining source tree (src/, migrations/, scripts/, docs/, etc.) excluding node_modules, .git, and package-lock.json.
