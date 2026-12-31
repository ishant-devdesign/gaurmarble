# Photo-first catalogue assistance

The editor can use local visual retrieval to speed up review. It does not identify the geological species of a stone. It does not use a hosted image AI, reverse-image search, third-party upload service, or large neural model.

1. Select or capture a photo using the existing editor. Crop or adjust it, then save the local image edit.
2. In Photo assist, select Suggest from photo. It estimates a dominant colour from the actual pixels and compares colour/lightness distributions, contrast and texture edge density with up to 24 published catalogue records, four concurrently. Only approved public catalogue image URLs can be used. The new photo stays entirely in memory on your device; only GETs for existing public catalogue data, tags and reference images occur. Reference access may fail due to network/CORS; the colour estimate still works.
3. Review the generic appearance title, available matching colour tags, and up to three similar reference entries. Their existing tag labels are shown as possibilities, not factual predictions. Only choose material, colour and pattern tags you can independently confirm; a strong visual resemblance does not prove the same identity. Extremely close matches prompt a duplicate review, not automatic deduplication.
4. Draft or regenerate a description based on your confirmed current title and selected tags. Review before applying. It never copies a reference description or invents origin, thickness, dimensions, application, availability or geology. The serial stays manually entered.
5. Review the normal wizard and publish. The existing catalogue save/publish flow uploads the selected photo only when the user explicitly publishes.

The visual score is a lightweight nearest-neighbour appearance comparison rather than semantic AI. A larger vision model is not included: it would require extra model download/compute, particularly on mobile, and still cannot reliably distinguish geological species from a photo. A future optional semantic classifier would require explicit approval, hardware/support testing and truthful quality measurements.

`node --test tests/photo-assist.test.mjs` exercises pixel descriptors, relative similarity, grounded taxonomy, description generation, URL policy, and GET-only analysis with a no-photo-upload fixture and failure fallback. Browser integration is evaluated separately in the actual wizard.
