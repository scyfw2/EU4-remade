# Regional conquest cover artwork

## East Asia 1805

William Alexander painted *Chinese Military Post on the River Eu-Ho* in 1793, using watercolour over pencil. The cover shows the guard and the riverside post. Wikimedia Commons lists the painting as public domain and credits its reproduction to Sally Liddell, *Sotheby's Art at Auction 1988–89*, p. 122. [Image, provenance and Public Domain Mark](https://commons.wikimedia.org/wiki/File:William_Alexander_Chinese_Military_Post_1793.jpg)

The game uses a detail of the work for `tex_conquest_east_asia_1805@2x.png`.

## India & Southeast Asia 1805

Robert Dodd painted *Battle of Pulo Aura* in about 1804. His oil painting depicts ships in the action off Pulau Aur on 15 February 1804. Wikimedia Commons credits the reproduction to Vallejo Gallery and marks the painting and its faithful reproduction as public domain. [Image, provenance and Public Domain Mark](https://commons.wikimedia.org/wiki/File:Robert_Dodd_-_Battle_of_Pulo_Aura.jpg)

The game uses a detail of the work for `tex_conquest_nanyang_1805@2x.png`.

The Chinese title is **南洋 1805**. Historically, *Nanyang* was a Chinese trading term for Southeast Asia. The English title names India as well, since the playable map extends west to the Indian subcontinent. In English, *South Seas* commonly refers to the South Pacific. [National Gallery Singapore on Nanyang](https://www.nationalgallery.sg/sg/en/learn-about-art/our-publications/digital-catalog/siapa-nama-kamu-exhibition-catalogue/chapters-overview/nanyang-reverie.html) · [Collins English Dictionary on South Seas](https://www.collinsdictionary.com/dictionary/english/south-seas)

## Game treatment and reproduction

Both covers use a wide crop, colour and contrast adjustments, and shading beneath the game's title. The 442 × 165 frame, corner transparency and engraved trim come from the six original in-game conquest textures. The public-domain credits above apply to the historical paintings.

The two separate title textures use **Italianno**, copyright 2009 The Italianno Project Authors, distributed under the SIL Open Font License 1.1. Their numerals come from the original game's 1806 and 1815 textures. Each region is rendered in the original ivory colour with a dark shadow. [Font source](https://github.com/google/fonts/blob/0b58fb370093f9a9f4ff785d94405710b79de67c/ofl/italianno/Italianno-Regular.ttf) · [Font copyright and license](https://github.com/google/fonts/blob/0b58fb370093f9a9f4ff785d94405710b79de67c/ofl/italianno/OFL.txt)

The four finished PNGs are in `rewrite/data/client/images`. To regenerate them, download each linked painting's **Original file** and the linked font, then run the command below from the source repository with Pillow installed. The script verifies both original JPEGs and the font by SHA-256. For a sparse checkout, pass `--originals` with the path to an installed copy of `data/client/images`.

```text
python tools/build_regional_conquest_covers.py --east "William Alexander Chinese Military Post 1793.jpg" --south "Robert Dodd - Battle of Pulo Aura.jpg" --font Italianno-Regular.ttf
```
