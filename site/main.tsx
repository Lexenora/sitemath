// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { render } from "preact";
import { Playground } from "../demo/editor";
import { Suite } from "../demo/suite";

render(<Playground />, document.getElementById("editor")!);
render(<Suite />, document.getElementById("verification")!);
