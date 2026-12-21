/* ESTADO DO PLANEJAMENTO */

import { parsePlanningBacklogCodes } from "./backlog.js";

const DEFAULT_PLANNING_AVERAGE_SPR =
    95;

const DEFAULT_PLANNING_DAILY_CAPACITY =
    20000;

const EMPTY_COLLECTION_POOL_EXCLUSIONS = Object.freeze({
    damageAndAnalysis: "",
    segregatedCommercial: "",
});
const EMPTY_BACKLOG = Object.freeze({ packages: "", bulky: "" });

const planningState = {
    averageSpr:
        DEFAULT_PLANNING_AVERAGE_SPR,

    dailyCapacity:
    DEFAULT_PLANNING_DAILY_CAPACITY,

    vehicleCounts: {
        cars: null,
        motorcycles: null,
        fiorinos: null,
    },

    collectionPool: {
        backlogPackages: null,
        backlogBulky: null,
        errors: null,
        added: null,
        removed: null,
    },

    backlog: { ...EMPTY_BACKLOG },

    collectionPoolExclusions: { ...EMPTY_COLLECTION_POOL_EXCLUSIONS },

    lhs: [],
};

let parcelBacklog = EMPTY_BACKLOG;
let parcelBacklogKeys = new Set();
const visibleBacklog = { ...EMPTY_BACKLOG };

/* CONTROLE INTERNO DOS LHS E DAS TOS */

const planningStateListeners =
    new Set();

const planningLhFields =
    new Set([
        "code",
        "quantity",
        "origin",
        "segregate",
        "segregateTos",
    ]);

const planningToFields =
    new Set([
        "code",
        "quantity",
    ]);

const planningGeneralFields =
    new Set([
        "averageSpr",
        "dailyCapacity",
    ]);

const planningVehicleFields =
    new Set([
        "cars",
        "motorcycles",
        "fiorinos",
    ]);

const planningCollectionPoolFields =
    new Set([
        "backlogPackages",
        "backlogBulky",
        "errors",
        "added",
        "removed",
    ]);

const planningBacklogFields =
    new Set([
        "packages",
        "bulky",
    ]);
    
let nextPlanningLhId = 1;
let nextPlanningToId = 1;

const MINIMUM_PLANNING_LHS = 8;
const MINIMUM_PLANNING_TOS_PER_LH = 1;

/* NORMALIZA UM TEXTO */

function normalizeTextValue(value) {
    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }

    return String(value);
}

/* NORMALIZA A QUANTIDADE */

function normalizeQuantity(value) {
    if (
        value === "" ||
        value === null ||
        value === undefined
    ) {
        return null;
    }

    const normalizedValue =
        String(value).trim();

    if (
        !/^\d+$/.test(
            normalizedValue,
        )
    ) {
        return null;
    }

    return Number(
        normalizedValue,
    );
}

/* CRIA O REGISTRO DE UMA TO */

function createPlanningToRecord(
    values = {},
    source = "manual",
) {
    return {
        id: nextPlanningToId++,

        code:
            normalizeTextValue(
                values.code,
            ),

        quantity:
            normalizeQuantity(
                values.quantity,
            ),

        source:
            normalizeTextValue(
                values.source || source,
            ),

        edited:
            Boolean(
                values.edited,
            ),
    };
}

/* CRIA O REGISTRO DE UM LH */

function createPlanningLhRecord(
    values = {},
    source = "manual",
) {
    const segregate =
        Boolean(
            values.segregate,
        );

    const segregateTos =
        segregate &&
        Boolean(
            values.segregateTos,
        );

    const receivedTos =
        Array.isArray(
            values.tos,
        )
            ? values.tos
            : [];

    const tos =
        receivedTos.map(
            function (to) {
                return createPlanningToRecord(
                    to,
                    source,
                );
            },
        );

    while (
        segregateTos &&
        tos.length <
            MINIMUM_PLANNING_TOS_PER_LH
    ) {
        tos.push(
            createPlanningToRecord(
                {},
                source,
            ),
        );
    }

    return {
        id: nextPlanningLhId++,

        code:
            normalizeTextValue(
                values.code,
            ),

        quantity:
            normalizeQuantity(
                values.quantity,
            ),

        origin:
            normalizeTextValue(
                values.origin,
            ),

        segregate,

        segregateTos,

        tos,

        source:
            normalizeTextValue(
                values.source || source,
            ),

        edited:
            Boolean(
                values.edited,
            ),
    };
}

function fillMinimumPlanningLhs() {
    let added = false;

    while (planningState.lhs.length < MINIMUM_PLANNING_LHS) {
        planningState.lhs.push(createPlanningLhRecord());
        added = true;
    }

    return added;
}

/* CRIA UMA CÓPIA DO ESTADO */

function getPlanningState() {
    return {
        averageSpr:
            planningState.averageSpr,

        dailyCapacity:
            planningState.dailyCapacity,

        vehicleCounts: {
            ...planningState.vehicleCounts,
        },

        collectionPool: {
            ...planningState.collectionPool,
        },

        backlog: { ...visibleBacklog },

        collectionPoolExclusions: { ...planningState.collectionPoolExclusions },
                    
        lhs:
            planningState.lhs.map(
                function (lh) {
                    return {
                        ...lh,

                        tos:
                            lh.tos.map(
                                function (to) {
                                    return {
                                        ...to,
                                    };
                                },
                            ),
                    };
                },
            ),
    };
}

function getPlanningManualBacklog() {
    return { ...planningState.backlog };
}

function getPlanningSessionState() {
    return { ...getPlanningState(), backlog: getPlanningManualBacklog() };
}

/* NOTIFICA UMA ALTERAÇÃO NO ESTADO */

function notifyPlanningState(change) {
    const stateSnapshot =
        getPlanningState();

    planningStateListeners.forEach(
        function (listener) {
            listener(
                stateSnapshot,
                change,
            );
        },
    );
}

/* ACOMPANHA ALTERAÇÕES NO ESTADO */

function subscribePlanningState(listener) {
    planningStateListeners.add(
        listener,
    );

    return function () {
        planningStateListeners.delete(
            listener,
        );
    };
}

/* ADICIONA UM LH */

function addPlanningLh(
    values = {},
    source = "manual",) {
    const lh =
        createPlanningLhRecord(
            values,
            source,
        );

    planningState.lhs.push(
        lh,
    );

    notifyPlanningState({
        type: "lh-added",
        id: lh.id,
    });

    return {
        ...lh,
    };
}

function ensureMinimumPlanningLhs() {
    const changed = fillMinimumPlanningLhs();

    if (changed) {
        notifyPlanningState({
            type: "lhs-minimum-restored"
        });
    }

    return changed;
}

/* ATUALIZA UM LH */

function updatePlanningLh(
    id,
    field,
    value,
) {
    if (
        !planningLhFields.has(
            field,
        )
    ) {
        return false;
    }

    const lh =
        planningState.lhs.find(
            function (currentLh) {
                return currentLh.id === id;
            },
        );

    if (!lh) {
        return false;
    }

    let normalizedValue;

    if (
        field === "segregate" ||
        field === "segregateTos"
    ) {
        normalizedValue =
            Boolean(value);

        if (
            field === "segregateTos" &&
            !lh.segregate
        ) {
            normalizedValue = false;
        }
    } else if (
        field === "quantity"
    ) {
        normalizedValue =
            normalizeQuantity(
                value,
            );
    } else {
        normalizedValue =
            normalizeTextValue(
                value,
            );
    }

    if (
        lh[field] === normalizedValue
    ) {
        return true;
    }

    lh[field] =
        normalizedValue;

    if (
        field === "segregate" &&
        !normalizedValue
    ) {
        lh.segregateTos = false;
    }

    if (
        field === "segregateTos" &&
        normalizedValue
    ) {
        while (
            lh.tos.length <
                MINIMUM_PLANNING_TOS_PER_LH
        ) {
            lh.tos.push(
                createPlanningToRecord(),
            );
        }
    }

    if (
        lh.source !== "manual"
    ) {
        lh.edited = true;
    }

    notifyPlanningState({
        type: "lh-updated",
        id,
        field,
    });

    return true;
}

/* ADICIONA UMA TO A UM LH */

function addPlanningTo(
    lhId,
    values = {},
    source = "manual",
) {
    const lh =
        planningState.lhs.find(
            function (currentLh) {
                return currentLh.id === lhId;
            },
        );

    if (
        !lh ||
        !lh.segregate ||
        !lh.segregateTos
    ) {
        return null;
    }

    const to =
        createPlanningToRecord(
            values,
            source,
        );

    lh.tos.push(
        to,
    );

    notifyPlanningState({
        type: "to-added",
        lhId,
        toId: to.id,
    });

    return {
        ...to,
    };
}

/* ATUALIZA UMA TO */

function updatePlanningTo(
    lhId,
    toId,
    field,
    value,
) {
    if (
        !planningToFields.has(
            field,
        )
    ) {
        return false;
    }

    const lh =
        planningState.lhs.find(
            function (currentLh) {
                return currentLh.id === lhId;
            },
        );

    const to =
        lh?.tos.find(
            function (currentTo) {
                return currentTo.id === toId;
            },
        );

    if (!to) {
        return false;
    }

    const normalizedValue =
        field === "quantity"
            ? normalizeQuantity(
                value,
            )
            : normalizeTextValue(
                value,
            );

    if (
        to[field] === normalizedValue
    ) {
        return true;
    }

    to[field] =
        normalizedValue;

    if (
        to.source !== "manual"
    ) {
        to.edited = true;
    }

    notifyPlanningState({
        type: "to-updated",
        lhId,
        toId,
        field,
    });

    return true;
}

/* REMOVE UMA TO */

function removePlanningTo(
    lhId,
    toId,
) {
    const lh =
        planningState.lhs.find(
            function (currentLh) {
                return currentLh.id === lhId;
            },
        );

    if (!lh) {
        return false;
    }

    const index =
        lh.tos.findIndex(
            function (to) {
                return to.id === toId;
            },
        );

    if (index === -1) {
        return false;
    }

    if (
        lh.segregateTos &&
        lh.tos.length <=
            MINIMUM_PLANNING_TOS_PER_LH
    ) {
        return false;
    }

    lh.tos.splice(
        index,
        1,
    );

    notifyPlanningState({
        type: "to-removed",
        lhId,
        toId,
    });

    return true;
}

/* LIMPA AS QUANTIDADES DOS VEÍCULOS */

function clearPlanningVehicleCounts() {
    let changed = false;

    planningVehicleFields.forEach(
        function (field) {
            if (
                planningState
                    .vehicleCounts[field] !==
                null
            ) {
                planningState
                    .vehicleCounts[field] =
                        null;

                changed = true;
            }
        },
    );

    return changed;
}

/* ATUALIZA UM CAMPO GERAL */

function updatePlanningGeneralField(
    field,
    value,
) {
    if (
        !planningGeneralFields.has(
            field,
        )
    ) {
        return false;
    }

    const receivedValue =
        normalizeQuantity(
            value,
        );

    const normalizedValue =
        field === "averageSpr" &&
        receivedValue === null
            ? DEFAULT_PLANNING_AVERAGE_SPR
            : receivedValue;

    const fieldChanged =
        planningState[field] !==
        normalizedValue;

    const vehicleCountsCleared =
        field === "averageSpr"
            ? clearPlanningVehicleCounts()
            : false;

    if (
        !fieldChanged &&
        !vehicleCountsCleared
    ) {
        return true;
    }

    planningState[field] =
        normalizedValue;

    notifyPlanningState({
        type: "general-field-updated",
        field,
        vehicleCountsCleared,
    });

    return true;
}

/* ATUALIZA A QUANTIDADE DE UM TIPO DE VEÍCULO */

function updatePlanningVehicleCount(
    field,
    value,
) {
    if (
        !planningVehicleFields.has(
            field,
        )
    ) {
        return false;
    }

    const normalizedValue =
        normalizeQuantity(
            value,
        );

    if (
        planningState
            .vehicleCounts[field] ===
        normalizedValue
    ) {
        return true;
    }

    planningState
        .vehicleCounts[field] =
            normalizedValue;

    notifyPlanningState({
        type: "vehicle-count-updated",
        field,
    });

    return true;
}

/* ATUALIZA UMA INFORMAÇÃO DA COLLECTION POOL */

function updatePlanningCollectionPoolField(
    field,
    value,
) {
    if (
        !planningCollectionPoolFields.has(
            field,
        )
    ) {
        return false;
    }

    const normalizedValue =
        normalizeQuantity(
            value,
        );

    if (
        planningState.collectionPool[field] ===
        normalizedValue
    ) {
        return true;
    }

    planningState.collectionPool[field] =
        normalizedValue;

    notifyPlanningState({
        type: "collection-pool-updated",
        field,
    });

    return true;
}

/* ATUALIZA UMA LISTA DE BRS DO BACKLOG */

function isParcelBacklogCode(code) {
    return parcelBacklogKeys.has(code.toUpperCase());
}

function refreshPlanningBacklog() {
    for (const field of planningBacklogFields) {
        const text = planningState.backlog[field];
        const manualCodes = parsePlanningBacklogCodes(text);
        const remainingCodes = manualCodes.filter(code => !isParcelBacklogCode(code));
        const manualText = remainingCodes.length === manualCodes.length ? text : remainingCodes.join("\n");
        visibleBacklog[field] = [parcelBacklog[field], manualText].filter(Boolean).join("\n");
    }
}

function updatePlanningParcelBacklog(commonCodes, bulkyCodes) {
    const packages = parsePlanningBacklogCodes(commonCodes.join("\n"));
    const commonKeys = new Set(packages.map(code => code.toUpperCase()));
    const bulky = parsePlanningBacklogCodes(bulkyCodes.join("\n"))
        .filter(code => !commonKeys.has(code.toUpperCase()));
    const next = { packages: packages.join("\n"), bulky: bulky.join("\n") };
    if (next.packages === parcelBacklog.packages && next.bulky === parcelBacklog.bulky) return;

    const previous = { ...visibleBacklog };
    parcelBacklog = next;
    parcelBacklogKeys = new Set([...commonKeys, ...bulky.map(code => code.toUpperCase())]);
    refreshPlanningBacklog();
    if (previous.packages !== visibleBacklog.packages || previous.bulky !== visibleBacklog.bulky) {
        notifyPlanningState({ type: "backlog-updated", source: "parcel", sessionChanged: false });
    }
}

function updatePlanningBacklogField(
    field,
    value,
) {
    if (
        !planningBacklogFields.has(
            field,
        )
    ) {
        return false;
    }

    const normalizedValue =
        normalizeTextValue(
            value,
        );

    if (
        visibleBacklog[field] ===
        normalizedValue
    ) {
        return true;
    }

    const previousManual = planningState.backlog[field];
    let manualText = normalizedValue;
    if (parcelBacklogKeys.size > 0) {
        const previousManualCodes = parsePlanningBacklogCodes(previousManual);
        const visibleManualCodes = previousManualCodes.filter(code => !isParcelBacklogCode(code));
        const enteredManualCodes = parsePlanningBacklogCodes(normalizedValue).filter(code => !isParcelBacklogCode(code));
        const hiddenManualCodes = previousManualCodes.filter(isParcelBacklogCode);
        manualText = enteredManualCodes.join("\n") === visibleManualCodes.join("\n")
            ? previousManual
            : [...enteredManualCodes, ...hiddenManualCodes].join("\n");
    }
    planningState.backlog[field] = manualText;
    visibleBacklog[field] = normalizedValue;

    notifyPlanningState({
        type: "backlog-updated",
        field,
        sessionChanged: previousManual !== manualText,
    });

    return true;
}

function updatePlanningCollectionPoolExclusion(field, value) {
    const exclusions = planningState.collectionPoolExclusions;
    if (!Object.hasOwn(exclusions, field)) return false;

    const text = normalizeTextValue(value);
    if (exclusions[field] !== text) {
        exclusions[field] = text;
        notifyPlanningState({ type: "collection-pool-exclusion-updated", field });
    }

    return true;
}

/* REINICIA A LISTA DE LHS */

function resetPlanningLhs() {
    planningState.lhs = [];

    nextPlanningLhId = 1;
    nextPlanningToId = 1;

    fillMinimumPlanningLhs();

    notifyPlanningState({
        type: "lhs-reset",
    });

    return true;
}

/* REINICIA TODO O RELATÓRIO DE PLANEJAMENTO */

function resetPlanningReport() {
    planningState.averageSpr =
        DEFAULT_PLANNING_AVERAGE_SPR;

    planningState.dailyCapacity =
        DEFAULT_PLANNING_DAILY_CAPACITY;

    planningVehicleFields.forEach(
        function (field) {
            planningState
                .vehicleCounts[field] =
                    null;
        },
    );

    planningCollectionPoolFields.forEach(
        function (field) {
            planningState
                .collectionPool[field] =
                    null;
        },
    );

    planningBacklogFields.forEach(
        function (field) {
            planningState.backlog[field] =
                "";
        },
    );

    planningState.collectionPoolExclusions = { ...EMPTY_COLLECTION_POOL_EXCLUSIONS };
    refreshPlanningBacklog();

    planningState.lhs = [];

    nextPlanningLhId = 1;
    nextPlanningToId = 1;

    fillMinimumPlanningLhs();

    notifyPlanningState({
        type: "planning-reset",
    });

    return true;
}

/* REMOVE UM LH */

function removePlanningLh(id) {
    if (planningState.lhs.length <= MINIMUM_PLANNING_LHS) {
        return false;
    }

    const index = planningState.lhs.findIndex(function(lh) {
        return lh.id === id;
    });

    if (index === -1) {
        return false;
    }

    planningState.lhs.splice(index, 1);

    notifyPlanningState({
        type: "lh-removed",
        id: id
    });

    return true;
}

/* SUBSTITUI OS LHS ATUAIS */

function replacePlanningLhs(
    lhs,
    source = "import",
) {
    const receivedLhs =
        Array.isArray(lhs)
            ? lhs
            : [];

    planningState.lhs =
        receivedLhs.map(
            function (lh) {
                return createPlanningLhRecord(
                    lh,
                    source,
                );
            },
        );

    fillMinimumPlanningLhs();

    notifyPlanningState({
        type: "lhs-replaced",
    });

    return true;
}

/* RESTAURA O ESTADO COMPLETO DE UMA SESSÃO */

function restorePlanningState(
    sessionState,
) {
    if (
        !sessionState ||
        typeof sessionState !== "object" ||
        Array.isArray(sessionState)
    ) {
        return false;
    }

    planningState.averageSpr =
        normalizeQuantity(
            sessionState.averageSpr,
        ) ??
        DEFAULT_PLANNING_AVERAGE_SPR;

    planningState.dailyCapacity =
        Object.prototype.hasOwnProperty.call(
            sessionState,
            "dailyCapacity",
        )
            ? normalizeQuantity(
                sessionState.dailyCapacity,
            )
            : DEFAULT_PLANNING_DAILY_CAPACITY;

    const vehicleCounts =
        sessionState.vehicleCounts &&
        typeof sessionState.vehicleCounts ===
            "object"
            ? sessionState.vehicleCounts
            : {};

    planningVehicleFields.forEach(
        function (field) {
            planningState
                .vehicleCounts[field] =
                    normalizeQuantity(
                        vehicleCounts[field],
                    );
        },
    );

    const collectionPool =
        sessionState.collectionPool &&
        typeof sessionState.collectionPool ===
            "object"
            ? sessionState.collectionPool
            : {};

    planningCollectionPoolFields.forEach(
        function (field) {
            planningState
                .collectionPool[field] =
                    normalizeQuantity(
                        collectionPool[field],
                    );
        },
    );

    const backlog =
        sessionState.backlog &&
        typeof sessionState.backlog ===
            "object"
            ? sessionState.backlog
            : {};

    planningBacklogFields.forEach(
        function (field) {
            planningState.backlog[field] =
                normalizeTextValue(
                    backlog[field],
                );
        },
    );

    for (const field of Object.keys(EMPTY_COLLECTION_POOL_EXCLUSIONS)) {
        planningState.collectionPoolExclusions[field] =
            normalizeTextValue(sessionState.collectionPoolExclusions?.[field]);
    }
    refreshPlanningBacklog();

    nextPlanningLhId = 1;
    nextPlanningToId = 1;

    planningState.lhs =
        (
            Array.isArray(
                sessionState.lhs,
            )
                ? sessionState.lhs
                : []
        ).map(
            function (lh) {
                return createPlanningLhRecord(
                    lh,
                    "session",
                );
            },
        );

    fillMinimumPlanningLhs();

    notifyPlanningState({
        type: "planning-session-imported",
    });

    return true;
}

export {
    DEFAULT_PLANNING_AVERAGE_SPR,
    DEFAULT_PLANNING_DAILY_CAPACITY,
    MINIMUM_PLANNING_LHS,
    MINIMUM_PLANNING_TOS_PER_LH,
    ensureMinimumPlanningLhs,
    addPlanningLh,
    addPlanningTo,
    getPlanningManualBacklog,
    getPlanningSessionState,
    getPlanningState,
    removePlanningLh,
    removePlanningTo,
    replacePlanningLhs,
    restorePlanningState,
    subscribePlanningState,
    updatePlanningCollectionPoolExclusion,
    updatePlanningCollectionPoolField,
    updatePlanningBacklogField,
    updatePlanningParcelBacklog,
    updatePlanningGeneralField,
    updatePlanningLh,
    updatePlanningTo,
    updatePlanningVehicleCount,
    resetPlanningLhs,
    resetPlanningReport,
};
