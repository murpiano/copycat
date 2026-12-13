declare const __COPYCAT_LEGACY__: boolean;

export const DIAGNOSTICS_ENABLED = typeof __COPYCAT_LEGACY__ === 'undefined' || !__COPYCAT_LEGACY__;
