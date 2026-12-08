import assert from "node:assert/strict";
import { test } from "node:test";

import {
    getExpeditionState,
    getExpeditionSummary,
    replaceExpeditionRoutes,
    resetExpeditionReport,
    restoreExpeditionState,
    updateExpeditionOperatorSelection,
} from "../js/reports/expedition/state.js";

test("progresso usa o status de todas as rotas sem depender dos conferentes selecionados", t => {
    t.after(resetExpeditionReport);
    replaceExpeditionRoutes([
        { code: "AT1", status: " VALIDATED ", initialOrders: 100, validationOperator: "Ana" },
        { code: "AT2", status: " validado ", initialOrders: 40, validationOperator: "Bruno" },
        { code: "AT3", status: "Not Validated", initialOrders: 25, validationOperator: "Ana" },
        { code: "AT4", status: "In Validation", initialOrders: 15, validationOperator: "Bruno" },
        { code: "AT5", status: "", initialOrders: 5 },
    ]);
    updateExpeditionOperatorSelection("Ana", false);

    function checkProgress() {
        const { totalRoutes, completedRoutes, pendingRoutes, validatedRoutes, floorVolume } = getExpeditionSummary();
        assert.equal(totalRoutes, 5);
        assert.equal(completedRoutes, 2);
        assert.equal(pendingRoutes, 3);
        assert.equal(validatedRoutes, 1);
        assert.equal(floorVolume, 85);
    }

    checkProgress();
    const savedState = getExpeditionState();
    resetExpeditionReport();
    const { hasData, completedRoutes, pendingRoutes } = getExpeditionSummary();
    assert.equal(hasData, false);
    assert.equal(completedRoutes, 0);
    assert.equal(pendingRoutes, 0);
    restoreExpeditionState(savedState);
    checkProgress();
});
