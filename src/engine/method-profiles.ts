export const DEFAULT_METHOD_PROFILE = "CRAVEZERO_LEGACY" as const;

export const LCC_SCOPE = "Building LCC covers design, construction, site management, energy and maintenance including service replacements. Demolition and disposal are excluded. The service-component residual credit is reported separately.";

export type MethodProfileId = typeof DEFAULT_METHOD_PROFILE;

export function getMethodDefaults(profile: MethodProfileId = DEFAULT_METHOD_PROFILE) {
  if (profile !== DEFAULT_METHOD_PROFILE) throw new Error("Unsupported method profile");
  return {
    referencePeriod: 40,
    interestRate: 0.0151,
    inflationRate: 0.0056,
    label: "CRAVEzero",
  };
}
