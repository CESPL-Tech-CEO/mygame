# mygame

Minecraft Bedrock add-on project.

## Packs

- Behavior Pack: `packs/CIServerModding_ArmourAndWeapons_BP/`
- Resource Pack: `packs/CIServerModding_ArmourAndWeapons_RP/`

## Generate / validate

This repo includes a small generator that produces the pack scaffold, JSON files, and pixel-art textures.

Run:

```bash
node tools/bedrock/generate.mjs
node tools/bedrock/validate-json.mjs
```

## Build (.mcaddon)

```bash
node tools/bedrock/generate.mjs --dist
```

This will create `dist/CIServerModding_ArmourAndWeapons.mcaddon` which you can import into Minecraft Bedrock.
