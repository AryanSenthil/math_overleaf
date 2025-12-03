export function extractEquations(text, startNumber = 1) {
    const equations = [];
    let autoNum = startNumber;
    // Match $$...$$ and \[...\] patterns
    const chatText = text.replace(/\$\$([^$]+)\$\$|\\\[([^\]]+)\\\]/g, (_match, dollarContent, bracketContent) => {
        const latex = (dollarContent || bracketContent).trim();
        // Check for \tag{} label - extract as label if non-numeric
        const tagMatch = latex.match(/\\tag\{([^}]+)\}/);
        const tagValue = tagMatch ? tagMatch[1] : undefined;
        // Always use sequential auto-numbering for display
        const eqNum = autoNum++;
        // Only use tag as label if it's not a number
        const tagAsNumber = tagValue ? parseInt(tagValue, 10) : NaN;
        const label = tagValue && isNaN(tagAsNumber) ? tagValue : undefined;
        // Clean latex by removing the tag
        const cleanLatex = tagMatch
            ? latex.replace(/\\tag\{[^}]+\}/, "").trim()
            : latex;
        equations.push({
            number: eqNum,
            latex: cleanLatex,
            label,
        });
        return `$$${latex}$$`;
    });
    return { chatText: chatText.trim(), equations };
}
// Extract variable definitions from text
export function extractVariables(text) {
    const variables = [];
    const seen = new Set();
    // Patterns for variable definitions
    const patterns = [
        /[Ll]et\s+([A-Za-z\u03B1-\u03C9\u0391-\u03A9_]\w*)\s*=\s*([^,.\n]+)/g,
        /[Dd]efine\s+([A-Za-z\u03B1-\u03C9\u0391-\u03A9_]\w*)\s+(?:as\s+)?([^,.\n]+)/g,
        /where\s+([A-Za-z\u03B1-\u03C9\u0391-\u03A9_]\w*)\s*=\s*([^,.\n]+)/g,
        /[Ss]tore\s+([A-Za-z\u03B1-\u03C9\u0391-\u03A9_]\w*)\s*=\s*([^,.\n]+)/g,
    ];
    for (const pattern of patterns) {
        let match;
        while ((match = pattern.exec(text)) !== null) {
            const symbol = match[1];
            if (!seen.has(symbol)) {
                seen.add(symbol);
                variables.push({
                    symbol,
                    expression: match[2].trim().replace(/\$\$/g, ""),
                    name: inferVariableName(symbol),
                });
            }
        }
    }
    return variables;
}
function inferVariableName(symbol) {
    const knownSymbols = {
        // Thermodynamics
        S: "Entropy",
        E: "Energy",
        T: "Temperature",
        P: "Pressure",
        V: "Volume",
        N: "Particle number",
        Z: "Partition function",
        F: "Helmholtz free energy",
        G: "Gibbs free energy",
        H: "Enthalpy",
        U: "Internal energy",
        "\u03B2": "Inverse temperature",
        "\u03BC": "Chemical potential",
        "\u03A9": "Number of microstates",
        // Quantum mechanics
        "\u03C8": "Wave function",
        "\u03A8": "Wave function",
        "\u03C6": "Potential / Phase",
        "\u03A6": "Flux",
        "\u03C1": "Density",
        "\u03C3": "Cross section / Conductivity",
        "\u03BB": "Wavelength",
        "\u03C9": "Angular frequency",
        k: "Wave number",
        m: "Mass",
        L: "Angular momentum",
        J: "Total angular momentum",
        // Electromagnetism
        B: "Magnetic field",
        A: "Vector potential",
        q: "Charge",
        I: "Current",
        R: "Resistance",
        C: "Capacitance",
    };
    return knownSymbols[symbol] || symbol;
}
//# sourceMappingURL=extract.js.map