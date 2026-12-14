/**
 * Citation data for LCCzero.
 *
 * References for calculation assumptions and historical background.
 */

export interface Citation {
  id: string;
  title: string;
  authors: string;
  year: string;
  publication: string;
  description: string;
  link?: string;
  fullCitation?: string;
}

/** Foundational paper behind the tool (CRAVEzero sensitivity analysis). */
export const FOUNDATIONAL_CITATIONS: Citation[] = [
  {
    id: "pernetti-2021-scs",
    title:
      "Sensitivity analysis as support for reliable life cycle cost evaluation applied to eleven nearly zero-energy buildings in Europe",
    authors: "Pernetti R., Garzia F., Filippi Oberegger U.",
    year: "2021",
    publication: "Sustainable Cities and Society 74, 103139",
    description:
      "Foundational methodological precedent. Applies DSA + EE sensitivity analysis to 11 nZEB case studies and identifies high-impact LCC parameters including interest rate, structural-element cost, construction maintenance cost, and HVAC maintenance cost.",
    link: "https://doi.org/10.1016/j.scs.2021.103139",
    fullCitation:
      "Pernetti, R., Garzia, F., & Filippi Oberegger, U. (2021). Sensitivity analysis as support for reliable life cycle cost evaluation applied to eleven nearly zero-energy buildings in Europe. Sustainable Cities and Society, 74, 103139. https://doi.org/10.1016/j.scs.2021.103139",
  },
  {
    id: "pernetti-2019-spreadsheet",
    title:
      "Towards the definition of a nZEB cost spreadsheet as a support tool for the design",
    authors: "Pernetti R., Garzia F., Paoletti G., Weiss T.",
    year: "2019",
    publication: "IOP Conference Series: Earth and Environmental Science 323, 012004",
    link: "https://doi.org/10.1088/1755-1315/323/1/012004",
    description:
      "Describes the development of the CRAVEzero cost spreadsheet.",
  },
  {
    id: "weiss-2019-cravezero",
    title:
      "Life cycle cost reduction and market acceleration for new nearly zero-energy buildings",
    authors:
      "Weiß T., Pernetti R., Garzia F., Köhler B., Stobbe M., Meier K., Berggren B.",
    year: "2019",
    publication: "IOP Conference Series: Earth and Environmental Science 323, 012002",
    link: "https://doi.org/10.1088/1755-1315/323/1/012002",
    description:
      "Frames the CRAVEzero programme: extra costs of nZEBs, processes, technologies and business models that informed the data collection behind the tool.",
  },
  {
    id: "cravezero-d22",
    title:
      "D2.2 — nZEB Life Cycle Costs: Spreadsheet with LCCs (case-study analysis)",
    authors: "CRAVEzero consortium",
    year: "2018",
    publication: "H2020 deliverable, GA 741223",
    description:
      "Table 14 lists 12 buildings. The 40-year results are historical benchmarks.",
    link: "https://www.cravezero.eu/wp-content/uploads/2018/09/CRAVEzero_D22_Spreadsheet-with-LCCs.pdf",
  },
];

/** Methodology — ISO 15686-5 + EN 15459 + Morris/Campolongo sensitivity. */
export const METHODOLOGY_CITATIONS: Citation[] = [
  {
    id: "iso-15686-5",
    title: "Buildings and constructed assets — Service life planning — Part 5: Life-cycle costing",
    authors: "ISO/TC 59/SC 14",
    year: "2017",
    publication: "ISO 15686-5:2017",
    description:
      "Scope reference for building and component LCC over a declared study period. The project calculation excludes demolition and disposal.",
    link: "https://www.iso.org/standard/61148.html",
  },
  {
    id: "en-15459-1",
    title:
      "Energy performance of buildings — Economic evaluation procedure for energy systems in buildings — Part 1",
    authors: "CEN/TC 228",
    year: "2017",
    publication: "EN 15459-1:2017 (UNI EN 15459-1:2018)",
    description:
      "Economic evaluation of energy systems. Service factors and lives come from the CRAVEzero workbook catalogue (Calc!B405:H483); the annual Group A maintenance rate is entered by the user.",
    link: "https://store.uni.com/uni-en-15459-1-2018",
  },
  {
    id: "nist-hb135", title: "Life Cycle Costing Manual for the Federal Energy Management Program",
    authors: "Kneifel J., Webb D.", year: "2025",
    publication: "NIST Handbook 135",
    description: "Basis for consistent real discounting, time of payment, and comparison of investment and operating cash flows.",
    link: "https://doi.org/10.6028/NIST.HB.135e2025",
  },
  {
    id: "eu-2025-2273", title: "Comparative methodology for cost-optimal energy performance levels",
    authors: "European Commission", year: "2025", publication: "Delegated Regulation (EU) 2025/2273, Annex I",
    description: "Methodological reference for straight-line remaining service value. This application calculates a project financial LCC.",
    link: "https://eur-lex.europa.eu/eli/reg_del/2025/2273/oj/eng",
  },
  {
    id: "ceec-code",
    title: "Code of Measurement for Cost Planning",
    authors: "European Council of Construction Economists (CEEC)",
    year: "2014",
    publication: "CEEC Code, version 1.2",
    link: "https://www.ceecorg.eu/wp-content/uploads/2024/03/CEEC-Code-of-Measurement-for-Cost-Planning-2014-v1.2-04-01-16.pdf",
    description: "Background to the organisation of construction cost groups in the CRAVEzero spreadsheet.",
  },
  {
    id: "morris-1991",
    link: "https://doi.org/10.1080/00401706.1991.10484804",
    title: "Factorial sampling plans for preliminary computational experiments",
    authors: "Morris M. D.",
    year: "1991",
    publication: "Technometrics 33(2), 161–174",
    description:
      "Original Elementary Effects (EE) global sensitivity method used in the foundational paper to rank input importance under varying baselines.",
  },
  {
    id: "campolongo-2007",
    link: "https://doi.org/10.1016/j.envsoft.2006.10.004",
    title: "An effective screening design for sensitivity analysis of large models",
    authors: "Campolongo F., Cariboni J., Saltelli A.",
    year: "2007",
    publication: "Environmental Modelling & Software 22(10), 1509–1518",
    description:
      "Trajectory-spread improvement on Morris's EE method — the variant actually applied in Pernetti et al. 2021.",
  },
];

/** Boundary conditions: interest rate, prices, inflation. */
export const BOUNDARY_CITATIONS: Citation[] = [
  {
    id: "fred-eurodiscount",
    title: "Interest Rates, Discount Rate for Euro Area",
    authors: "International Monetary Fund via FRED",
    year: "2009–2016",
    publication: "FRED Economic Data",
    description:
      "Historical rate series used in CRAVEzero research. The application accepts a nominal interest rate and derives the real rate using the entered inflation.",
    link: "https://fred.stlouisfed.org/series/INTDSREZQ193N",
  },
  {
    id: "copiello-2017",
    link: "https://doi.org/10.1016/j.energy.2017.06.159",
    title:
      "Evaluation of energy retrofit in buildings under conditions of uncertainty: The prominence of the discount rate",
    authors: "Copiello S., Gabrielli L., Bonifaci P.",
    year: "2017",
    publication: "Energy 137, 104–117",
    description:
      "Examines the role of discount-rate uncertainty in retrofit decisions.",
  },
  {
    id: "di-giuseppe-2017",
    link: "https://doi.org/10.1016/j.enbuild.2017.03.055",
    title:
      "Probabilistic life cycle costing of existing buildings retrofit interventions towards nZE target",
    authors: "Di Giuseppe E., Iannaccone M., Telloni M., D'Orazio M., Di Perna C.",
    year: "2017",
    publication: "Energy and Buildings 144, 416–432",
    description:
      "Background on probabilistic cost evaluation of retrofit alternatives.",
  },
];

/** Energy modelling and PHPP. */
export const ENERGY_CITATIONS: Citation[] = [
  {
    id: "phpp-2012",
    title: "Passive House Planning Package (PHPP)",
    authors: "Feist W., Pfluger R., Schnieders J., Kah O., Kaufmann B., Krick B.",
    year: "2012",
    publication: "Passive House Institute, Darmstadt",
    description:
      "PHPP can provide annual energy data. Enter the final energy figures from your own study.",
    link: "https://passivehouse.com/04_phpp/04_phpp.htm",
  },
  {
    id: "epbd-2024",
    title: "Directive on the energy performance of buildings (recast)",
    authors: "European Parliament and Council",
    year: "2024",
    publication: "Directive (EU) 2024/1275",
    description: "Regulatory background. This demonstration evaluates project costs only.",
    link: "https://eur-lex.europa.eu/eli/dir/2024/1275/oj/eng",
  },
];

/** Convenience: every citation, indexed by id. */
export const ALL_CITATIONS: Record<string, Citation> = Object.fromEntries(
  [
    ...FOUNDATIONAL_CITATIONS,
    ...METHODOLOGY_CITATIONS,
    ...BOUNDARY_CITATIONS,
    ...ENERGY_CITATIONS,
  ].map((c) => [c.id, c]),
);
