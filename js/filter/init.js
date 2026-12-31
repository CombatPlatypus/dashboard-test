import {
    createHeaderIndex,
    findBestClipboardSource,
    normalizeText,
    parseClipboardHtmlRows,
    parseClipboardRows,
} from "./clipboard-source.js";

const SUPPORTED_EXTENSIONS =
    new Set([
        "xlsx",
        "xls",
        "csv",
    ]);

const DEFAULT_FILTER_PURPOSE = "export-damage";
const FILTER_INITIAL_MESSAGE =
    "Importe a base de Rastreio de Pedidos do SPX e informe um código BR por linha.";

const NOTIFICATION_ICONS =
    Object.freeze({
        idle:
            "images/geral-icons/bell-icon.svg",

        info:
            "images/geral-icons/bell-icon.svg",

        success:
            "images/geral-icons/success-icon.svg",

        warning:
            "images/geral-icons/alert-icon.svg",

        error:
            "images/geral-icons/error-icon.svg",
    });

/*
 * Cada finalidade concentra as regras de leitura,
 * filtragem, projeção de colunas e nome do arquivo.
 */

const FILTER_PURPOSES =
    Object.freeze({
        "export-analysis":
            Object.freeze({
                label:
                    "Base de Análise (.CSV - Relatório Final)",

                sourceType:
                    "file",

                filterColumn:
                    "Shipment_id",

                outputSuffix:
                    "export-analises",

                columns:
                    Object.freeze([
                        "Shipment_id",
                        "binding_entity",
                        "AT_Number",
                        "driver_id",
                        "motorista",
                        "item_names",
                    ]),

                exportIgnoredColumns:
                    Object.freeze([
                        "Shipment_id",
                    ]),

                includeCsvHeaders:
                    false,

                preserveUnmatchedRows:
                    true,

                keepFirstOccurrence:
                    true,

                previewColumnLabels:
                    Object.freeze({
                        Shipment_id:
                            "Código BR",

                        binding_entity:
                            "Rota",

                        AT_Number:
                            "AT",

                        driver_id:
                            "ID do Motorista",

                        motorista:
                            "Motorista",
                    }),

                previewHiddenColumns:
                    Object.freeze([
                        "item_names",
                    ]),
            }),

        "export-damage":
            Object.freeze({
                label:
                    "Base de Avarias (.CSV - Rastreio de Pedidos)",

                sourceType:
                    "file",

                filterColumn:
                    "Order ID",

                outputSuffix:
                    "export-avaria",

                columns:
                    Object.freeze([
                        "Order ID",
                        "Status",
                        "Current Station",
                    ]),

                csvIgnoredColumns:
                    Object.freeze([
                        "Order ID",
                    ]),

                requiredColumns:
                    Object.freeze([
                        "Order ID",
                        "Status",
                        "Current Station",
                        "Current Station Received Time",
                    ]),

                oldestByColumn:
                    "Current Station Received Time",

                previewColumnLabels:
                    Object.freeze({
                        "Order ID":
                            "Código BR",

                        Status:
                            "Status Inicial",

                        "Current Station":
                            "Estação Inicial",
                    }),
            }),

        "export-damage-clipboard":
            Object.freeze({
                label:
                    "Base de Avarias (Área de Transferência)",

                sourceType:
                    "clipboard",

                filterColumn:
                    "Order ID",

                outputSuffix:
                    "export-avaria-area-transferencia",

                columns:
                    Object.freeze([
                        "Order ID",
                        "Status",
                        "Current Station",
                        "Data",
                    ]),

                csvIgnoredColumns:
                    Object.freeze([
                        "Order ID",
                    ]),

                requiredColumns:
                    Object.freeze([
                        "Order ID",
                        "Status",
                        "Current Station",
                    ]),

                columnAliases:
                    Object.freeze({
                        "Order ID":
                            Object.freeze([
                                "Ordem ID",
                                "SPX TN (Número de rastreamento)",
                                "SPX Tracking Number",
                            ]),

                        Status:
                            Object.freeze([
                                "Status do pedido",
                                "Order Status",
                            ]),

                        "Current Station":
                            Object.freeze([
                                "Station Atual",
                            ]),
                    }),

                oldestByColumn:
                    "Data",

                preserveUnmatchedRows:
                    true,

                unmatchedCellValue:
                    "",

                previewColumnLabels:
                    Object.freeze({
                        "Order ID":
                            "Código BR",

                        Status:
                            "Status Inicial",

                        "Current Station":
                            "Estação Inicial",

                        Data:
                            "Data",
                    }),
            }),

    });

const elements = {
    notification:
        document.getElementById(
            "filterNotification",
        ),

    notificationIcon:
        document.getElementById(
            "filterNotificationIcon",
        ),

    notificationText:
        document.getElementById(
            "filterNotificationText",
        ),

    copyButton:
        document.getElementById(
            "filterCopyButton",
        ),

    saveButton:
        document.getElementById(
            "filterSaveButton",
        ),

    importButton:
        document.getElementById(
            "filterImportButton",
        ),

    fileInput:
        document.getElementById(
            "filterFileInput",
        ),

    clearButton:
        document.getElementById(
            "filterClearButton",
        ),

    purpose:
        document.getElementById(
            "filterPurpose",
        ),

    values:
        document.getElementById(
            "filterValues",
        ),

    lineCount:
        document.getElementById(
            "filterLineCount",
        ),

    applyButton:
        document.getElementById(
            "filterApplyButton",
        ),

    previewEmpty:
        document.getElementById(
            "filterPreviewEmpty",
        ),

    previewResult:
        document.getElementById(
            "filterPreviewResult",
        ),

    previewSummary:
        document.getElementById(
            "filterPreviewSummary",
        ),

    previewTable:
        document.getElementById(
            "filterPreviewTable",
        ),
};

const FILTER_SESSION_STORAGE_KEY = "dashboard-filter-session-v1";
let filterImportSequence = 0;
let pendingSessionPurpose = "";

const filterState = {
    sourceFileName: "",

    sourceSheetName: "",

    sourceRows: [],

    headerIndexes: new Map(),

    activeColumns: [],

    resultRows: [],

    unmatchedValues: [],
};

function formatCellValue(value) {
    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }

    return String(value);
}

function formatPurposeColumnValue(
    purpose,
    column,
    value,
) {
    const formatter =
        purpose.columnFormatters?.[
            column
        ];

    if (
        typeof formatter ===
        "function"
    ) {
        return formatter(value);
    }

    return value ?? "";
}

function createUtcTimestamp(
    year,
    month,
    day,
    hour = 0,
    minute = 0,
    second = 0,
    millisecond = 0,
) {
    const timestamp =
        Date.UTC(
            year,
            month - 1,
            day,
            hour,
            minute,
            second,
            millisecond,
        );

    const parsedDate =
        new Date(timestamp);

    if (
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() !== month - 1 ||
        parsedDate.getUTCDate() !== day ||
        parsedDate.getUTCHours() !== hour ||
        parsedDate.getUTCMinutes() !== minute ||
        parsedDate.getUTCSeconds() !== second
    ) {
        return Number.NaN;
    }

    return timestamp;
}

function parseComparableDateTime(value) {
    if (value instanceof Date) {
        return value.getTime();
    }

    if (
        typeof value === "number" &&
        Number.isFinite(value)
    ) {
        return Date.UTC(
            1899,
            11,
            30,
        ) + value * 86400000;
    }

    const formattedValue =
        formatCellValue(value)
            .trim();

    if (!formattedValue) {
        return Number.NaN;
    }

    const excelSerialMatch =
        formattedValue.match(
            /^\d+(?:\.\d+)?$/,
        );

    if (excelSerialMatch) {
        const excelSerial =
            Number(formattedValue);

        if (
            excelSerial > 0 &&
            excelSerial < 2958466
        ) {
            return Date.UTC(
                1899,
                11,
                30,
            ) + excelSerial * 86400000;
        }
    }

    const isoMatch =
        formattedValue.match(
            /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:[.,](\d{1,3}))?)?)?$/,
        );

    if (isoMatch) {
        return createUtcTimestamp(
            Number(isoMatch[1]),
            Number(isoMatch[2]),
            Number(isoMatch[3]),
            Number(isoMatch[4] ?? 0),
            Number(isoMatch[5] ?? 0),
            Number(isoMatch[6] ?? 0),
            Number(
                (isoMatch[7] ?? "0")
                    .padEnd(3, "0"),
            ),
        );
    }

    const dayFirstMatch =
        formattedValue.match(
            /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:[.,](\d{1,3}))?)?)?$/,
        );

    if (dayFirstMatch) {
        return createUtcTimestamp(
            Number(dayFirstMatch[3]),
            Number(dayFirstMatch[2]),
            Number(dayFirstMatch[1]),
            Number(dayFirstMatch[4] ?? 0),
            Number(dayFirstMatch[5] ?? 0),
            Number(dayFirstMatch[6] ?? 0),
            Number(
                (dayFirstMatch[7] ?? "0")
                    .padEnd(3, "0"),
            ),
        );
    }

    const parsedTimestamp =
        Date.parse(formattedValue);

    return Number.isNaN(
        parsedTimestamp,
    )
        ? Number.NaN
        : parsedTimestamp;
}

function setNotification(
    message,
    type = "info",
) {
    const normalizedType =
        Object.prototype.hasOwnProperty.call(
            NOTIFICATION_ICONS,
            type,
        )
            ? type
            : "info";

    elements.notification.dataset
        .notificationType =
            normalizedType;

    elements.notificationIcon.src =
        NOTIFICATION_ICONS[
            normalizedType
        ];

    elements.notificationText.textContent =
        message;
}

function syncPurposeSelect() {
    if (
        window.jQuery &&
        typeof window.jQuery.fn
            .select2 === "function"
    ) {
        window
            .jQuery(
                elements.purpose,
            )
            .trigger(
                "change.select2",
            );
    }
}

function parseFilterValues() {
    const values =
        elements.values.value
            .split(/\r?\n/)
            .map(function (value) {
                return value.trim();
            })
            .filter(Boolean);

    const uniqueValues = [];
    const normalizedValues =
        new Set();

    values.forEach(
        function (value) {
            const normalizedValue =
                normalizeText(value);

            if (
                !normalizedValue ||
                normalizedValues.has(
                    normalizedValue,
                )
            ) {
                return;
            }

            normalizedValues.add(
                normalizedValue,
            );

            uniqueValues.push(value);
        },
    );

    return {
        values,
        uniqueValues,
        normalizedValues,
    };
}

function updateLineCount() {
    const { values } = parseFilterValues();

    const lineLabel =
        values.length === 1
            ? "linha"
            : "linhas";

    elements.lineCount.textContent =
        `${values.length} ${lineLabel}`;

    elements.clearButton.disabled = !elements.values.value && !filterState.sourceFileName;
}

function getFileExtension(fileName) {
    return String(fileName)
        .split(".")
        .pop()
        ?.toLocaleLowerCase("pt-BR") ?? "";
}

function isSupportedFile(file) {
    return Boolean(file) &&
        SUPPORTED_EXTENSIONS.has(
            getFileExtension(
                file.name,
            ),
        );
}

function findCompatibleSheet(
    workbook,
    purpose,
) {
    let closestSheet = null;

    for (
        const sheetName
        of workbook.SheetNames
    ) {
        const worksheet =
            workbook.Sheets[
                sheetName
            ];

        const rows =
            window.XLSX.utils
                .sheet_to_json(
                    worksheet,
                    {
                        header: 1,
                        defval: "",
                        raw: false,
                        blankrows: false,
                    },
                );

        if (rows.length === 0) {
            continue;
        }

        const headerIndexes =
            createHeaderIndex(
                rows[0],
            );

        const requiredColumns =
            purpose.requiredColumns ??
            purpose.columns;

        const missingColumns =
            requiredColumns.filter(
                function (column) {
                    return !headerIndexes.has(
                        normalizeText(
                            column,
                        ),
                    );
                },
            );

        const sheetCandidate = {
            sheetName,
            rows,
            headerIndexes,
            missingColumns,
        };

        if (missingColumns.length === 0) {
            return sheetCandidate;
        }

        if (
            !closestSheet ||
            missingColumns.length <
                closestSheet
                    .missingColumns
                    .length
        ) {
            closestSheet =
                sheetCandidate;
        }
    }

    return closestSheet;
}

function clearPreview() {
    const tableHead =
        elements.previewTable
            .querySelector("thead");

    const tableBody =
        elements.previewTable
            .querySelector("tbody");

    tableHead.replaceChildren();
    tableBody.replaceChildren();

    elements.previewSummary.textContent =
        "";

    elements.previewResult.hidden =
        true;

    elements.previewEmpty.hidden =
        false;

    filterState.resultRows = [];
    filterState.unmatchedValues = [];

    elements.copyButton.disabled =
        true;

    elements.saveButton.disabled =
        true;
}

function getSelectedPurpose() {
    return FILTER_PURPOSES[
        elements.purpose.value
    ];
}

function getActivePurposeColumns(
    purpose,
) {
    return filterState
        .activeColumns.length > 0
        ? filterState.activeColumns
        : purpose.columns;
}

function syncImportButton() {
    const purpose =
        getSelectedPurpose();

    elements.importButton.disabled =
        !purpose;

    elements.fileInput.accept = Array.from(SUPPORTED_EXTENSIONS, extension => "." + extension).join(",");
}

function clearImportedSource() {
    filterState.sourceFileName = "";
    filterState.sourceSheetName = "";
    filterState.sourceRows = [];
    filterState.headerIndexes = new Map();
    filterState.activeColumns = [];
    elements.fileInput.value = "";
    elements.applyButton.disabled = true;
    elements.clearButton.disabled = !elements.values.value;
    clearPreview();
}

function resetPanel({
    notification = true,
} = {}) {
    filterImportSequence += 1;
    elements.values.value = "";
    clearImportedSource();
    updateLineCount();

    elements.purpose.value = DEFAULT_FILTER_PURPOSE;
    elements.purpose.disabled = false;

    syncPurposeSelect();
    syncImportButton();

    if (notification) {
        setNotification(
            FILTER_INITIAL_MESSAGE,
            "idle",
        );
    }
}

function saveFilterSession() {
    try {
        const storage = window.sessionStorage;
        pendingSessionPurpose = "";
        if (!filterState.sourceFileName && !elements.values.value) {
            storage.removeItem(FILTER_SESSION_STORAGE_KEY);
            return;
        }
        storage.setItem(FILTER_SESSION_STORAGE_KEY, JSON.stringify({
            purpose: elements.purpose.value,
            sourceFileName: filterState.sourceFileName,
            sourceSheetName: filterState.sourceSheetName,
            sourceRows: filterState.sourceRows,
            headerIndexes: [...filterState.headerIndexes],
            activeColumns: filterState.activeColumns,
            values: elements.values.value,
            applied: !elements.previewResult.hidden,
        }));
    } catch (error) {
        console.warn("Não foi possível guardar a filtragem na sessão da aba.", error);
        setNotification("A filtragem atual não pôde ser guardada nesta aba.", "warning");
    }
}

function restoreFilterSession() {
    try {
        const saved = window.sessionStorage.getItem(FILTER_SESSION_STORAGE_KEY);
        if (!saved) return;

        const session = JSON.parse(saved);
        if (typeof session?.purpose === "string" && !Object.hasOwn(FILTER_PURPOSES, session.purpose)) {
            window.sessionStorage.removeItem(FILTER_SESSION_STORAGE_KEY);
            return;
        }
        if (
            typeof session?.purpose !== "string" ||
            typeof session.sourceFileName !== "string" ||
            typeof session.sourceSheetName !== "string" ||
            typeof session.values !== "string" ||
            !Array.isArray(session.sourceRows) ||
            !session.sourceRows.every(Array.isArray) ||
            !Array.isArray(session.activeColumns) ||
            !session.activeColumns.every(column => typeof column === "string") ||
            !Array.isArray(session.headerIndexes)
        ) {
            throw new TypeError("A sessão de filtragem é inválida.");
        }

        if (session.purpose !== elements.purpose.value) {
            pendingSessionPurpose = session.purpose;
            return;
        }
        pendingSessionPurpose = "";
        const headerIndexes = new Map(session.headerIndexes);
        elements.values.value = session.values;
        updateLineCount();
        if (!session.sourceFileName) return;

        filterState.sourceFileName = session.sourceFileName;
        filterState.sourceSheetName = session.sourceSheetName;
        filterState.sourceRows = session.sourceRows;
        filterState.headerIndexes = headerIndexes;
        filterState.activeColumns = session.activeColumns;
        elements.applyButton.disabled = !filterState.sourceRows.length;
        elements.clearButton.disabled = false;
        syncImportButton();

        if (session.applied) {
            filterRows();
        } else {
            setNotification("Base recuperada da sessão desta aba.", "success");
        }
    } catch (error) {
        console.warn("Não foi possível recuperar a filtragem da sessão da aba.", error);
        resetPanel({ notification: false });
        setNotification("Não foi possível recuperar a filtragem desta aba.", "warning");
    }
}

async function readWorkbook(file) {
    if (!isSupportedFile(file)) {
        throw new Error(
            "Formato não suportado. Selecione um arquivo XLSX, XLS ou CSV.",
        );
    }

    if (
        !window.XLSX ||
        typeof window.XLSX.read !==
            "function"
    ) {
        throw new Error(
            "A biblioteca de leitura de planilhas não foi carregada.",
        );
    }

    const fileData =
        await file.arrayBuffer();

    let workbookData = fileData;
    let workbookType = "array";

    if (getFileExtension(file.name) === "csv") {
        try {
            // A leitura binária altera acentos em CSV UTF-8 sem BOM.
            workbookData =
                new TextDecoder("utf-8", { fatal: true })
                    .decode(fileData);
            workbookType = "string";
        } catch {
            // Preserva a leitura original para codificações antigas.
        }
    }

    const workbook =
        window.XLSX.read(
            workbookData,
            {
                type: workbookType,
                cellDates: true,
                cellFormula: false,
            },
        );

    if (
        !Array.isArray(
            workbook.SheetNames,
        ) ||
        workbook.SheetNames.length === 0
    ) {
        throw new Error(
            "O arquivo não possui nenhuma aba legível.",
        );
    }

    return workbook;
}

async function readClipboardContent() {
    if (!navigator.clipboard) {
        throw new Error(
            "O navegador não disponibilizou acesso à área de transferência.",
        );
    }

    let readError = null;

    if (
        typeof navigator.clipboard.read ===
        "function"
    ) {
        try {
            const items =
                await navigator.clipboard
                    .read();

            let text = "";
            let html = "";

            for (const item of items) {
                if (
                    !html &&
                    item.types.includes(
                        "text/html",
                    )
                ) {
                    const blob =
                        await item.getType(
                            "text/html",
                        );

                    html =
                        await blob.text();
                }

                if (
                    text ||
                    !item.types.includes(
                        "text/plain",
                    )
                ) {
                    continue;
                }

                const blob =
                    await item.getType(
                        "text/plain",
                    );

                text = await blob.text();
            }

            if (text || html) {
                return {
                    text,
                    html,
                };
            }
        } catch (error) {
            readError = error;
        }
    }

    if (
        typeof navigator.clipboard
            .readText === "function"
    ) {
        try {
            const text =
                await navigator.clipboard
                    .readText();

            if (text) {
                return {
                    text,
                    html: "",
                };
            }
        } catch (error) {
            readError = error;
        }
    }

    if (
        readError?.name ===
        "NotAllowedError"
    ) {
        throw new Error(
            "O navegador bloqueou a área de transferência. Permita o acesso e clique novamente.",
        );
    }

    throw new Error(
        "Não foi possível ler a área de transferência.",
    );
}

async function importFile(file) {
    if (!file) {
        return;
    }

    const purpose =
        getSelectedPurpose();

    if (
        !purpose ||
        purpose.sourceType !== "file"
    ) {
        setNotification(
            "Selecione uma finalidade de arquivo antes de importar.",
            "warning",
        );

        return;
    }

    const currentImport = ++filterImportSequence;
    clearImportedSource();
    setNotification(
        "Lendo arquivo...",
        "info",
    );

    elements.importButton.disabled =
        true;

    try {
        const workbook =
            await readWorkbook(file);
        if (currentImport !== filterImportSequence) return;

        const compatibleSheet =
            findCompatibleSheet(
                workbook,
                purpose,
            );

        if (!compatibleSheet) {
            throw new Error(
                `O arquivo não possui uma aba com cabeçalhos legíveis para ${purpose.label}.`,
            );
        }

        if (
            compatibleSheet
                .missingColumns
                .length > 0
        ) {
            throw new Error(
                `Colunas obrigatórias ausentes: ${compatibleSheet.missingColumns.join(", ")}.`,
            );
        }

        if (compatibleSheet.rows.length < 2) {
            throw new Error("Nenhuma linha de dados foi encontrada abaixo dos cabeçalhos.");
        }

        filterState.sourceFileName = file.name;

        filterState.sourceSheetName =
            compatibleSheet.sheetName;

        filterState.sourceRows =
            compatibleSheet.rows.slice(1);

        filterState.headerIndexes =
            compatibleSheet.headerIndexes;

        filterState.activeColumns = [...purpose.columns];
        elements.applyButton.disabled = false;
        elements.clearButton.disabled =
            false;

        elements.values.focus();

        setNotification(
            "Arquivo importado. Clique em Filtrar Linhas para buscar os BRs informados.",
            "success",
        );
    } catch (error) {
        if (currentImport !== filterImportSequence) return;

        setNotification(
            error instanceof Error
                ? error.message
                : "Não foi possível ler o arquivo selecionado.",
            "error",
        );
    } finally {
        if (currentImport === filterImportSequence) {
            elements.fileInput.value = "";
            syncImportButton();
            saveFilterSession();
        }
    }
}

async function importClipboard(purpose) {
    const currentImport = ++filterImportSequence;
    clearImportedSource();
    setNotification(
        "Lendo dados da área de transferência...",
        "info",
    );

    elements.importButton.disabled =
        true;

    try {
        const clipboardContent =
            await readClipboardContent();
        if (currentImport !== filterImportSequence) return;

        const htmlRows =
            parseClipboardHtmlRows(
                clipboardContent.html,
            );

        const textRows =
            parseClipboardRows(
                clipboardContent.text,
            );

        const compatibleSource =
            findBestClipboardSource(
                [
                    htmlRows,
                    textRows,
                ],
                purpose,
            );

        if (!compatibleSource) {
            throw new Error(
                "A área de transferência não possui cabeçalhos legíveis.",
            );
        }

        if (
            compatibleSource
                .missingColumns
                .length > 0
        ) {
            throw new Error(
                `Colunas obrigatórias ausentes: ${compatibleSource.missingColumns.join(", ")}. Copie também a linha de cabeçalhos.`,
            );
        }

        const sourceStartIndex = compatibleSource.rowIndex + 1;

        const sourceRows =
            compatibleSource
                .rows
                .slice(
                    sourceStartIndex,
                )
                .filter(
                    function (row) {
                        return row.some(
                            function (cell) {
                                return Boolean(
                                    formatCellValue(
                                        cell,
                                    ).trim(),
                                );
                            },
                        );
                    },
                );

        if (sourceRows.length === 0) {
            throw new Error(
                "Nenhuma linha de dados foi encontrada abaixo dos cabeçalhos.",
            );
        }

        filterState.sourceFileName = "area-de-transferencia";

        filterState.sourceSheetName =
            "Área de transferência";

        filterState.sourceRows =
            sourceRows;

        filterState.headerIndexes =
            compatibleSource
                .headerIndexes;

        filterState.activeColumns = purpose.columns.filter(column =>
            compatibleSource.headerIndexes.has(normalizeText(column)));
        elements.applyButton.disabled = false;
        elements.clearButton.disabled =
            false;

        elements.values.focus();

        setNotification(
            `Área de transferência importada com ${sourceRows.length} linha(s). Clique em Filtrar Linhas para buscar os BRs informados.`,
            "success",
        );
    } catch (error) {
        if (currentImport !== filterImportSequence) return;

        setNotification(
            error instanceof Error
                ? error.message
                : "Não foi possível importar os dados copiados.",
            "error",
        );
    } finally {
        if (currentImport === filterImportSequence) {
            syncImportButton();
            saveFilterSession();
        }
    }
}

function handlePurposeChange() {
    filterImportSequence += 1;
    clearImportedSource();
    syncImportButton();

    const purpose =
        getSelectedPurpose();

    if (!purpose) {
        setNotification(
            FILTER_INITIAL_MESSAGE,
            "idle",
        );

        return;
    }

    if (
        purpose.sourceType ===
        "clipboard"
    ) {
        setNotification(
            "Copie o trecho da tabela ou a página inteira do SPX e clique em Importar.",
            "info",
        );

        return;
    }

    setNotification(
        `Finalidade "${purpose.label}" selecionada. Clique em Importar para escolher o arquivo.`,
        "info",
    );
}

function createTableCell(
    tagName,
    value,
) {
    const cell =
        document.createElement(
            tagName,
        );

    cell.textContent =
        formatCellValue(value);

    return cell;
}

function renderPreview(
    purpose,
    previewRows,
    matchedRowCount,
    unmatchedValues,
) {
    const tableHead =
        elements.previewTable
            .querySelector("thead");

    const tableBody =
        elements.previewTable
            .querySelector("tbody");

    const headerRow =
        document.createElement("tr");

    const activeColumns =
        getActivePurposeColumns(
            purpose,
        );

    const hiddenPreviewColumns =
        new Set(
            (
                purpose.previewHiddenColumns ??
                []
            ).map(
                normalizeText,
            ),
        );

    const previewColumnIndexes =
        activeColumns.reduce(
            function (
                columnIndexes,
                column,
                columnIndex,
            ) {
                if (
                    !hiddenPreviewColumns.has(
                        normalizeText(
                            column,
                        ),
                    )
                ) {
                    columnIndexes.push(
                        columnIndex,
                    );
                }

                return columnIndexes;
            },
            [],
        );

    previewColumnIndexes.forEach(
        function (columnIndex) {
            headerRow.appendChild(
                createTableCell(
                    "th",
                    purpose.previewColumnLabels?.[
                        activeColumns[
                            columnIndex
                        ]
                    ] ?? activeColumns[
                        columnIndex
                    ],
                ),
            );
        },
    );

    tableHead.replaceChildren(headerRow);

    const bodyFragment =
        document.createDocumentFragment();

    if (previewRows.length === 0) {
        const emptyRow =
            document.createElement("tr");

        const emptyCell =
            createTableCell(
                "td",
                "Nenhuma linha corresponde aos valores informados.",
            );

        emptyCell.colSpan =
            previewColumnIndexes.length;

        emptyCell.classList.add(
            "filter-empty-row",
        );

        emptyRow.appendChild(
            emptyCell,
        );

        bodyFragment.appendChild(
            emptyRow,
        );
    } else {
        previewRows.forEach(
            function (row) {
                const tableRow =
                    document.createElement(
                        "tr",
                    );

                previewColumnIndexes.forEach(
                    function (
                        columnIndex,
                    ) {
                        tableRow.appendChild(
                            createTableCell(
                                "td",
                                row[
                                    columnIndex
                                ],
                            ),
                        );
                    },
                );

                bodyFragment.appendChild(
                    tableRow,
                );
            },
        );
    }

    tableBody.replaceChildren(
        bodyFragment,
    );

    const rowLabel =
        matchedRowCount === 1
            ? "linha encontrada"
            : "linhas encontradas";

    const unmatchedLabel =
        unmatchedValues.length === 1
            ? "valor não encontrado"
            : "valores não encontrados";

    const unmatchedMessage =
        unmatchedValues.length > 0
            ? ` ${unmatchedValues.length} ${unmatchedLabel}.`
            : "";

    elements.previewSummary.textContent =
        `${matchedRowCount} ${rowLabel} na aba "${filterState.sourceSheetName}".${unmatchedMessage}`;

    elements.previewEmpty.hidden = true;
    elements.previewResult.hidden =
        false;
}

function filterRows() {
    const purpose =
        FILTER_PURPOSES[
            elements.purpose.value
        ];

    if (
        !purpose ||
        filterState.sourceRows.length === 0
    ) {
        setNotification(
            "Selecione uma finalidade válida antes de filtrar.",
            "error",
        );

        return;
    }

    const {
        values,
        uniqueValues,
        normalizedValues,
    } = parseFilterValues();

    if (uniqueValues.length === 0) {
        setNotification(
            `Informe ao menos um ${purpose.filterColumn} para filtrar.`,
            "warning",
        );

        return;
    }

    const filterColumnIndex = filterState.headerIndexes.get(normalizeText(purpose.filterColumn));
    const activeColumns = getActivePurposeColumns(purpose);
    const outputColumnIndexes = activeColumns.map(column =>
        filterState.headerIndexes.get(normalizeText(column)));

    const oldestColumnIndex =
        purpose.oldestByColumn
            ? filterState
                .headerIndexes
                .get(
                    normalizeText(
                        purpose.oldestByColumn,
                    ),
                )
            : undefined;

    const keepFirstOccurrence =
        purpose.keepFirstOccurrence ===
            true ||
        (
            Boolean(
                purpose.oldestByColumn,
            ) &&
            oldestColumnIndex ===
                undefined
        );

    const selectedResultByValue =
        new Map();

    filterState.sourceRows.forEach(
        function (sourceRow) {
            const filterValue = normalizeText(sourceRow[filterColumnIndex]);
            if (!normalizedValues.has(filterValue)) return;

            const resultRow =
                outputColumnIndexes.map(
                    function (
                        columnIndex,
                        outputColumnIndex,
                    ) {
                        return formatPurposeColumnValue(
                            purpose,
                            activeColumns[
                                outputColumnIndex
                            ],
                            sourceRow[
                                columnIndex
                            ],
                        );
                    },
                );

            const priorityTimestamp =
                oldestColumnIndex ===
                    undefined
                    ? Number.NaN
                    : parseComparableDateTime(
                        sourceRow[
                            oldestColumnIndex
                        ],
                    );

            const selected = selectedResultByValue.get(filterValue);
            if (!selected || (!keepFirstOccurrence && Number.isFinite(priorityTimestamp) &&
                (!Number.isFinite(selected.priorityTimestamp) || priorityTimestamp < selected.priorityTimestamp))) {
                selectedResultByValue.set(filterValue, { resultRow, priorityTimestamp });
            }
        },
    );

    /*
     * Mantém uma única linha para cada valor colado.
     * Finalidades com oldestByColumn usam a data mais
     * antiga. Sem essa coluna, mantém a primeira linha.
     * A montagem abaixo preserva a ordem da textarea.
     */

    const orderedResultRows =
        uniqueValues
            .map(
                function (value) {
                    return selectedResultByValue
                        .get(
                            normalizeText(
                                value,
                            ),
                        )
                        ?.resultRow;
                },
            );

    const matchedRows =
        orderedResultRows.filter(
            Boolean,
        );

    const outputFilterColumnIndex = activeColumns.indexOf(purpose.filterColumn);

    const previewRows =
        purpose.preserveUnmatchedRows
            ? orderedResultRows.map(
                function (
                    resultRow,
                    valueIndex,
                ) {
                    if (resultRow) {
                        return resultRow;
                    }

                    return activeColumns.map(
                        function (
                            _,
                            columnIndex,
                        ) {
                            return columnIndex ===
                                outputFilterColumnIndex
                                ? uniqueValues[
                                    valueIndex
                                ]
                                : purpose.unmatchedCellValue ??
                                    "—";
                        },
                    );
                },
            )
            : matchedRows;

    const matchedValues =
        new Set(
            selectedResultByValue.keys(),
        );

    const unmatchedValues =
        uniqueValues.filter(
            function (value) {
                return !matchedValues.has(
                    normalizeText(value),
                );
            },
        );

    filterState.resultRows =
        purpose.preserveUnmatchedRows
            ? previewRows
            : matchedRows;

    filterState.unmatchedValues =
        unmatchedValues;

    renderPreview(
        purpose,
        previewRows,
        matchedRows.length,
        unmatchedValues,
    );

    const hasResults =
        filterState.resultRows.length > 0;

    elements.copyButton.disabled =
        !hasResults;

    elements.saveButton.disabled =
        !hasResults;

    const duplicateCount =
        values.length -
        uniqueValues.length;

    const duplicateMessage =
        duplicateCount > 0
            ? ` ${duplicateCount} repetido(s) ignorado(s).`
            : "";

    if (matchedRows.length === 0) {
        setNotification(
            "Nenhum valor informado foi encontrado no arquivo.",
            "warning",
        );

        return;
    }

    const unmatchedMessage =
        unmatchedValues.length > 0
            ? ` ${unmatchedValues.length} não encontrado(s).`
            : "";

    setNotification(
        `Filtragem concluída: ${matchedRows.length} linha(s).${unmatchedMessage}${duplicateMessage}`,
        unmatchedValues.length > 0
            ? "warning"
            : "success",
    );
}

function createSafeFileBaseName(
    fileName,
) {
    return String(fileName)
        .replace(/\.[^.]+$/, "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") ||
        "arquivo-filtrado";
}

function downloadBlob(
    blob,
    fileName,
) {
    const downloadUrl =
        URL.createObjectURL(blob);

    const downloadLink =
        document.createElement("a");

    downloadLink.href = downloadUrl;
    downloadLink.download = fileName;

    document.body.appendChild(
        downloadLink,
    );

    downloadLink.click();
    downloadLink.remove();

    window.setTimeout(
        function () {
            URL.revokeObjectURL(
                downloadUrl,
            );
        },
        0,
    );
}

function createFilteredWorksheet(
    purpose,
    includeHeaders,
    ignoredColumns = purpose.exportIgnoredColumns ?? [],
) {
    const activeColumns =
        getActivePurposeColumns(
            purpose,
        );

    const ignoredColumnNames =
        new Set(
            ignoredColumns.map(
                normalizeText,
            ),
        );

    const exportColumnIndexes =
        activeColumns.reduce(
            function (
                columnIndexes,
                column,
                columnIndex,
            ) {
                if (
                    !ignoredColumnNames.has(
                        normalizeText(
                            column,
                        ),
                    )
                ) {
                    columnIndexes.push(
                        columnIndex,
                    );
                }

                return columnIndexes;
            },
            [],
        );

    const exportRows =
        filterState.resultRows.map(
            function (row) {
                return exportColumnIndexes.map(
                    function (columnIndex) {
                        return row[columnIndex];
                    },
                );
            },
        );

    const matrix =
        includeHeaders
            ? [
                exportColumnIndexes.map(
                    function (columnIndex) {
                        return activeColumns[
                            columnIndex
                        ];
                    },
                ),
                ...exportRows,
            ]
            : exportRows;

    return window.XLSX.utils
        .aoa_to_sheet(
            matrix,
        );
}

async function copyFilteredData() {
    const purpose =
        FILTER_PURPOSES[
            elements.purpose.value
        ];

    if (
        !purpose ||
        filterState.resultRows.length === 0
    ) {
        setNotification(
            "Aplique uma filtragem com resultados antes de copiar.",
            "warning",
        );

        return;
    }

    if (
        !window.XLSX ||
        !navigator.clipboard ||
        typeof navigator.clipboard
            .writeText !== "function"
    ) {
        setNotification(
            "O navegador não permitiu copiar os dados filtrados.",
            "error",
        );

        return;
    }

    const worksheet =
        createFilteredWorksheet(
            purpose,
            false,
        );

    const clipboardContent =
        window.XLSX.utils
            .sheet_to_csv(
                worksheet,
                {
                    FS: "\t",
                    RS: "\n",
                },
            );

    try {
        await navigator.clipboard
            .writeText(
                clipboardContent,
            );

        setNotification(
            `${filterState.resultRows.length} linha(s) filtrada(s) copiada(s) para a área de transferência.`,
            "success",
        );
    } catch (error) {
        console.error(
            "Não foi possível copiar os dados filtrados:",
            error,
        );

        setNotification(
            "Não foi possível copiar os dados filtrados.",
            "error",
        );
    }
}

function saveFilteredFile() {
    const purpose =
        FILTER_PURPOSES[
            elements.purpose.value
        ];

    if (
        !purpose ||
        filterState.resultRows.length === 0
    ) {
        setNotification(
            "Aplique uma filtragem com resultados antes de salvar.",
            "warning",
        );

        return;
    }

    if (!window.XLSX) {
        setNotification(
            "A biblioteca de exportação não foi carregada.",
            "error",
        );

        return;
    }

    const worksheet =
        createFilteredWorksheet(
            purpose,
            purpose.includeCsvHeaders !==
                false,
            purpose.csvIgnoredColumns,
        );

    const csvContent =
        window.XLSX.utils
            .sheet_to_csv(
                worksheet,
            );

    const csvBlob =
        new Blob(
            [
                "\uFEFF",
                csvContent,
            ],
            {
                type:
                    "text/csv;charset=utf-8",
            },
        );

    const fileName =
        `${createSafeFileBaseName(filterState.sourceFileName)}_${purpose.outputSuffix}.csv`;

    downloadBlob(
        csvBlob,
        fileName,
    );

    setNotification(
        `CSV salvo com ${filterState.resultRows.length} linha(s) filtrada(s).`,
        "success",
    );
}

function handleValuesInput() {
    updateLineCount();

    if (
        filterState.resultRows.length > 0 ||
        !elements.previewResult.hidden
    ) {
        clearPreview();

        setNotification(
            "Os valores foram alterados. Aplique a filtragem novamente para atualizar a prévia.",
            "info",
        );
    }
    saveFilterSession();
}

elements.importButton.addEventListener(
    "click",
    async function () {
        const purpose =
            getSelectedPurpose();

        if (!purpose) {
            setNotification(
                "Selecione uma finalidade antes de importar.",
                "warning",
            );

            elements.purpose.focus();

            return;
        }

        if (
            purpose.sourceType ===
            "clipboard"
        ) {
            await importClipboard(
                purpose,
            );

            return;
        }

        elements.fileInput.click();
    },
);

elements.fileInput.addEventListener(
    "change",
    async function () {
        const [file] =
            elements.fileInput.files;

        await importFile(file);
    },
);

elements.clearButton.addEventListener(
    "click",
    function () {
        resetPanel();

        setNotification(
            "Os dados importados e a filtragem foram descartados.",
            "success",
        );
        saveFilterSession();
    },
);

function changeFilterPurpose() {
    handlePurposeChange();
    if (elements.purpose.value === pendingSessionPurpose) {
        restoreFilterSession();
    } else {
        saveFilterSession();
    }
}

if (window.jQuery) {
    window
        .jQuery(
            elements.purpose,
        )
        .on(
            "change.filterPanel",
            changeFilterPurpose,
        );
} else {
    elements.purpose.addEventListener(
        "change",
        changeFilterPurpose,
    );
}

elements.values.addEventListener(
    "input",
    handleValuesInput,
);

elements.applyButton.addEventListener(
    "click",
    function () {
        filterRows();
        saveFilterSession();
    },
);

elements.copyButton.addEventListener(
    "click",
    copyFilteredData,
);

elements.saveButton.addEventListener(
    "click",
    saveFilteredFile,
);

resetPanel();
restoreFilterSession();
