function parsePlanningBacklogCodes(value) {
    const codes = String(value ?? "").split(/[\s,;]+/).filter(Boolean);
    const unique = new Map();
    for (const code of codes) {
        const key = code.toUpperCase();
        if (!unique.has(key)) unique.set(key, code);
    }
    return [...unique.values()];
}

export { parsePlanningBacklogCodes };
