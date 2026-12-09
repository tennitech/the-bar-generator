# Nucleotide bar

## Encoding and input

Enter at least 30 bases to export, with up to 50 allowed. These are tool limits,
not biological requirements. There is no length dropdown. Input accepts A, T, C,
G and U, converts lowercase to uppercase and removes other characters. Mixed T/U
is allowed and labeled as mixed DNA/RNA notation. Input, query, share and
rendering paths enforce the same 50-base bound. Retired length fields in older
links are ignored; actual sequences are retained up to 50 without padding.

One tooth represents one entered base, from left to right in the conventional
5′ to 3′ direction. Below 30, the preview uses 30 positions with dashed outlines
for missing bases. From 30 to 50, all positions contain actual bases. Tooth width
uses the current slot pitch, 250 / max(30, count) at reference width 250.
The gap stays fixed at 16% of the 30-base pitch for all counts. At reference
width 250, teeth are 7 units wide through 30 bases, then shrink smoothly to
3.67 units at 50. The gap remains 1.33 units throughout. Other bar sizes scale
this gap proportionally. This keeps the accepted short-sequence spacing as
more bases enter the bar.
The final gap remains positive. This is a visual encoding rule,
not a claim about molecular size. Preview, header and exports share the geometry.

The two user-supplied references, `rna bar 1.svg` and `RNA Bar 2.svg`, establish
the separated and backbone treatments. Original primitives implement them in
the existing 500 × 36 design area, scaled to 250 × 18 reference units. The
connected variant adds the intentional backbone. Official lettering, spacing
and export clear space are unchanged.

## Shape convention

A has a rounded tip; T/U a rounded notch; G a pointed tip; C an angular notch.
This is a design convention. It is not a universal molecular symbol standard or
a diagram of atoms, bonds, a duplex or molecular size. The complementary shapes
refer to canonical A–T in DNA, A–U in RNA and C–G pairing. U shares T's shape,
so the artwork alone does not distinguish DNA from RNA notation.

Primary sources:

- [NHGRI base pair](https://www.genome.gov/genetics-glossary/Base-Pair)
- [NHGRI uracil](https://www.genome.gov/genetics-glossary/Uracil)
- [Jackson Laboratory base pairing](https://www.informatics.jax.org/glossary/base_pair)

## Presets

The three presets are coding-region excerpts from transcripts studied by
RPI researchers and collaborators. They follow the source records' DNA-letter
convention, using T in 5′ to 3′ order. Positions are one-based and inclusive
within each versioned transcript. NCBI EFetch GenBank records were used to
verify the annotated CDS and exact sequence for every excerpt on December 9,
2026.

| Preset | RefSeq and transcript coordinates | Bases |
| --- | --- | --- |
| `frq` · Fungal circadian clock | [XM_011396823.1, 3363–3410](https://www.ncbi.nlm.nih.gov/nuccore/XM_011396823.1?report=fasta&from=3363&to=3410) | `GTACTTCCTGACGACCATTTTGTGATGCTCGTCACCACTCGCCGCGTC` |
| `NRS1` · Baker’s yeast | [NM_001181940.1, 1–50](https://www.ncbi.nlm.nih.gov/nuccore/NM_001181940.1?report=fasta&from=1&to=50) | `ATGGATATGCTTCATAATAAATGTAGTGATGCTATCAAAAGCACCTCCAA` |
| `APP` · Human amyloid precursor | [NM_000484.4, 2269–2316](https://www.ncbi.nlm.nih.gov/nuccore/NM_000484.4?report=fasta&from=2269&to=2316) | `GTGGGCGGTGTTGTCATAGCGACAGTGATCGTCATCACCTTGGTGATG` |

- `frq` covers FRQ residues 770–785 of the long *Neurospora crassa* protein.
  This includes the pair of arginines at 783–784 implicated in binding FRH.
  [Hurley and colleagues' circadian-clock study](https://www.nature.com/articles/s41467-024-47761-z)
- `NRS1` is the first 50 coding bases in the baker's yeast (*Saccharomyces
  cerevisiae* S288C) RefSeq record. The researchers characterized and named
  NRS1 for its role in cell-cycle entry under nitrogen limitation.
  [Study co-authored by Catherine Royer](https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.3001548)
- `APP` covers reference APP770 residues 707–722, including Val715 and Thr719.
  These correspond to V44 and T48 in the study's amyloid-beta numbering. The
  reference window records the position studied by the team.
  [Wang and colleagues' APP study](https://www.nature.com/articles/ncomms4037)

The link below the dropdown opens the study, and the adjacent RefSeq link
identifies the exact displayed bases. Shortening a preset to a matching
prefix of at least 30 bases updates the RefSeq range. The app treats other
inputs as custom sequences and makes no gene identification from short text.
Randomize chooses a different preset and a different available length from
30 through that preset's full length. Undo restores the preceding sequence,
including incomplete input. Reset restores the 48-base `frq` excerpt and
separate bases. Older links that specify a sequence restore those letters as
custom input if they no longer match a preset. Archived launcher examples
specify their historical sequence explicitly. The live launcher samples from
the current editor.

## Completion and limit feedback

The progress display has a 30-base minimum marker and a 50-base maximum. Below
30, the input border and progress feedback are red and Export is unavailable.
At 30, a brief green confirmation, check mark and green border show readiness.
The user can keep typing through 50 while the export actions remain enabled.
At 50, the neutral count says “Maximum reached. Ready to export.”
Only the artwork uses the base data; no control color enters the files.

An attempt to exceed 50 leaves the accepted sequence at 50, flashes the input
outline red and shakes it briefly. A polite inline notice explains the maximum.
Its red color ends with the 650 ms outline cue. The notice then uses the normal
secondary text color and clears four seconds after the last rejected edit.
An accepted edit or leaving the field clears it immediately. The 50-base cap,
neutral maximum label and export readiness remain. Reduced motion removes
translation and animation while keeping the short red outline and text. The
notice itself never moves. Repeated rejected edits renew its timeout without
rewriting the same live-region text.

[Carbon's character-counter guidance](https://www.carbondesignsystem.com/building-blocks/core/components/text-input/guidelines)
supports a visible count, an enforced maximum and feedback when that maximum
is reached. The four-second notice duration is a project choice, not an
industry requirement. A valid capped sequence does not carry a lasting error.

Input handlers cover ordinary typing, paste, selection replacement and
composition commits. WebKit's early native maxlength path has a key-event
fallback. Formatted paste is sanitized before the 50-base cap, so spaces do not
consume base positions. Overflow paste accepts the available bases and reports
the remainder. Selection replacement at 50 remains available.

The unavailable Export trigger stays focusable. Hover, keyboard focus and touch
show the same minimum explanation; Escape and outside interaction dismiss it.
File/copy actions and direct snapshots enforce the minimum. SVG, PNG and
clipboard output contain no dashed slots, green/red indicators or limit UI.

## Verification

All 711 unit tests in 63 suites pass. Focused Chromium and WebKit checks cover
empty and partial input, 29/30/31 and 49/50
boundaries, the same gap at every count in previews and exports, fixed containment, native over-limit typing,
notice expiry and renewal, blur/edit dismissal, polite live-region markup,
formatted/overlong paste, selection replacement, simulated composition commit, reduced
motion, SVG/PNG downloads, Randomize/Undo/Reset, reload, retired query/share
fields and desktop/phone layouts. Review images are stored in
`references/review-images/nucleotide-completion/`, including the limit warning.
All three Home samples exactly match the shared renderer.

Automated checks and visual review do not establish owner acceptance, manual
screen-reader output, physical mobile/IME behavior, native-app paste acceptance
or formal RPI approval. Existing asset permission questions remain separate.
