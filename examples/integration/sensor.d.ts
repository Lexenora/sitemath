// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§20–21
export declare function above(value: number, limit: number): boolean;
export declare const scale: { readonly unit: string };
export declare function sample(stop: AbortSignal): Promise<number>;
export declare function rows(): Iterable<number>;
export declare function readings(next: (n: number) => void, close: () => void, fail: () => void, stop: AbortSignal): void;
export declare function kilograms(text: string): Promise<number>;
export declare function calibrate(): void;
