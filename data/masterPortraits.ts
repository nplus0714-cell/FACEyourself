/** Square legendary-investor portraits mapped one-to-one to FACE type codes. */
export const MASTER_PORTRAIT_BY_CODE: Record<string, string> = {
  ARLC: '/images/masters/master-01-warren-buffett.webp',
  ARLD: '/images/masters/master-02-ray-dalio.webp',
  ARTC: '/images/masters/master-03-george-soros.webp',
  ARTD: '/images/masters/master-04-james-simons.webp',
  AILC: '/images/masters/master-05-cathie-wood-masayoshi-son.webp',
  AILD: '/images/masters/master-06-peter-lynch.webp',
  AITC: '/images/masters/master-07-jesse-livermore.webp',
  AITD: '/images/masters/master-08-william-oneil.webp',
  PRLC: '/images/masters/master-09-charlie-munger.webp',
  PRLD: '/images/masters/master-10-john-bogle.webp',
  PRTC: '/images/masters/master-11-michael-burry.webp',
  PRTD: '/images/masters/master-12-stanley-druckenmiller.webp',
  PILC: '/images/masters/master-13-philip-fisher.webp',
  PILD: '/images/masters/master-14-andre-kostolany.webp',
  PITC: '/images/masters/master-15-nassim-taleb.webp',
  PITD: '/images/masters/master-16-david-tepper.webp',
};

/** Actual subjects of the existing portraits when they differ from the Legend text. */
export const MASTER_PORTRAIT_ALT_BY_CODE: Partial<Record<string, string>> = {
  PRTD: '史丹利·德魯肯米勒（Stanley Druckenmiller）的既有肖像',
  PILC: '菲利普·費雪（Philip Fisher）的肖像',
  AITD: "威廉·歐尼爾（William O'Neil）的既有肖像",
  PITC: '納西姆·塔雷伯（Nassim Taleb）的既有肖像',
  PITD: '大衛·泰珀（David Tepper）的既有肖像',
};
