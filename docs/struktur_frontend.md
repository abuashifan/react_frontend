# Struktur Frontend

Peta ringkas untuk AI agent di `/workspace/frontend`.

Gunakan file ini dulu saat mencari lokasi file. Fokus ke file yang ditulis di bawah; jangan buang token untuk menelusuri `node_modules/` atau asset build kecuali memang sedang debug build.

## Root

```text
.
|____.claude/
| |____settings.local.json
|____.env.example
|____.gitignore
|____AGENTS.md
|____CLAUDE.md
|____README.md
|____components.json
|____praproductions-docs/
| |____frontend-backend-gap-audit-2026-06-15.md
|____docs/
| |____AGENT_ENTRY_POINT.md
| |____audit-design-spec-2026-06-14.md
| |____audit_docs/
| | |____audit-00-backend-audit-index.md
| | |____audit-01-architecture-overview.md
| | |____audit-02-api-route-map.md
| | |____audit-03-database-erd-and-models.md
| | |____audit-04-sales-workflow-audit.md
| | |____audit-05-purchase-workflow-audit.md
| | |____audit-06-inventory-workflow-audit.md
| | |____audit-07-accounting-and-reporting-audit.md
| | |____audit-08-business-rules-and-validation-map.md
| | |____audit-09-risk-gap-and-improvement-backlog.md
| | |____audit-design-tablet-first.md
| | |____audit-10-ai-agent-context.md
| | |____audit-ar-account-mapping-erd.md
| | |____audit-coding-standards.md
| | |____audit-frontend-api-contract.md
| | |____audit-gap-completion-tracker.md
| | |____audit-tech-stack.md
| | |____audit-11-frontend-global-contract-map-16-06-26.md
| | |____audit-12-frontend-ux-workflow-audit-16-06-26.md
| | |____audit-13-manual-frontend-audit-tracker-17-06-26.md
| |____design_docs/
| | |____design-A1-topbar-ribbon.md
| | |____design-A2-ribbon-overflow-tablet.md
| | |____design-B-auth-pages.md
| | |____design-C1-datatable.md
| | |____design-C2-filter-sidebar.md
| | |____design-C3-searchable-select.md
| | |____design-C4-tablet-datatable-viewport.md
| | |____design-C5-filter-sidebar-tablet.md
| | |____design-D1-form-layout.md
| | |____design-D2-line-items-table.md
| | |____design-D3-bottom-action-bar.md
| | |____design-D4-form-summary.md
| | |____design-D5-document-locked-banner.md
| | |____design-D6-tablet-form-viewport.md
| | |____design-E2-toast.md
| | |____design-E3-void-dialog.md
| | |____design-E4-empty-state.md
| | |____design-E5-overlay-collision-rules.md
| | |____design-E6-focus-keyboard-accessibility.md
| | |____design-E7-status-badges.md
| | |____design-F1-onboarding-wizard.md
| | |____design-G-settings.md
| | |____design-H1-dashboard.md
| | |____design-H2-dashboard-tablet-landscape.md
| | |____design-I-reports.md
| | |____design-J1-tablet-landscape-shell.md
| | |____design-K-mobile-bottom-navigation.md
| | |____design-L-error-pages.md
| | |____design-M-print-export.md
| |____gap_docs/
| | |____gap-00-master-index.md
| | |____gap-01-p0-contract-fixes.md
| | |____gap-02-settings-access-mismatch.md
| | |____gap-03-missing-modules.md
| | |____gap-04-setup-wizard-refactor.md
| | |____gap-05-dashboard-no-backend.md
| | |____gap-06-report-gaps.md
| | |____gap-07-master-data-dto-contract.md
| | |____gap-08-transaction-dto-number-contract.md
| | |____gap-09-audit-12-ux-workflow-fixes.md
| | |____gap-10-audit-13-remediation-roadmap.md
| | |____gap-11-state-only-navigation-shell.md
| |____issue_docs/
| | |____issue-01-permission-keys.md
| | |____issue-02-ribbon-paths.md
| | |____issue-03-fiscal-year-http-methods.md
| | |____issue-04-bank-recon-methods.md
| | |____issue-05-settings-endpoints.md
| | |____issue-06-report-endpoint-fixes.md
| | |____issue-07-route-ribbon-canonical-map.md
| | |____issue-08-product-dto-and-table.md
| | |____issue-09-master-data-delete-actions.md
| | |____issue-10-journal-list-totals-and-account-labels.md
| | |____issue-11-dashboard-graceful-fallback.md
| | |____issue-12-searchable-select-selected-options-audit.md
| | |____issue-13-formatters-null-invalid-guard.md
| | |____issue-14-api-error-display-and-form-errors.md
| | |____issue-15-datatable-reuse-and-sticky-column-audit.md
| | |____issue-16-reports-runtime-contract.md
| | |____issue-17-stock-balance-dto-detail.md
| | |____issue-18-transaction-list-filters.md
| | |____issue-19-datatable-selection-bulk-void.md
| | |____issue-20-persistent-form-draft.md
| | |____issue-21-searchable-select-preload.md
| | |____issue-22-date-input-normalization.md
| | |____issue-23-primary-tab-close-all.md
| | |____issue-24-fixed-assets-ribbon-empty.md
| | |____issue-25-document-edit-mode-policy.md
| | |____issue-26-lint-debt-cleanup.md
| | |____issue-27-phase-24-runtime-router-foundation.md
| | |____issue-28-phase-25-master-data-account-mapping-canonical.md
| | |____issue-29-phase-26-accounting-foundation-opening-balance.md
| | |____issue-30-phase-27-cash-bank-contract-reconciliation.md
| | |____issue-31-phase-28-sales-transaction-contract.md
| | |____issue-32-phase-29-ar-subledger-reports.md
| | |____issue-33-phase-30-purchase-transaction-contract.md
| | |____issue-34-phase-31-ap-subledger-reports.md
| | |____issue-35-phase-32-inventory-integrity-workflow.md
| | |____issue-36-phase-33-fixed-assets-runtime-core.md
| | |____issue-37-phase-34-fixed-assets-lifecycle-reports.md
| | |____issue-38-phase-35-period-end-processing.md
| | |____issue-39-phase-36-financial-operational-reports.md
| | |____issue-40-phase-37-settings-access-dashboard-router.md
| | |____issue-41-phase-38-cross-cutting-ux-accessibility-consistency.md
| | |____issue-42-phase-39-full-regression-data-repair-audit-closure.md
| |____praproduction_docs/
| | |____CLAUDE.md
| | |____spec-01-project-context.md
| | |____spec-02-stack-and-dependencies.md
| | |____spec-03-folder-structure.md
| | |____spec-04-design-tokens.md
| | |____spec-05-layout-and-navigation.md
| | |____spec-06-responsive-rules.md
| | |____spec-07-component-library.md
| | |____spec-08-form-architecture.md
| | |____spec-09-table-and-list.md
| | |____spec-10-document-workflow.md
| | |____spec-11-permission-rules.md
| | |____spec-12-api-integration.md
| | |____spec-13-filter-and-search.md
| | |____spec-14-notification-rules.md
| | |____spec-15-module-patterns.md
| | |____spec-16-reports-module.md
| | |____spec-17-auth-and-company.md
| | |____spec-18-onboarding-wizard.md
| | |____spec-19-settings-module.md
| | |____spec-20-dashboard.md
| | |____spec-21-error-pages-and-print-export.md
| | |____spec-22-implementation-roadmap.md
| | |____spec-23-tablet-first-layout-rules.md
| | |____spec-24-auth-session-contract-clarifications.md
| | |____spec-25-viewport-list.md
| | |____spec-26-p0-contract-fixes.md
| | |____spec-27-settings-access-refactor.md
| | |____spec-28-fixed-assets-module.md
| | |____spec-29-opening-balance-module.md
| | |____spec-30-setup-wizard-refactor.md
| | |____spec-31-period-end-module.md
| | |____spec-32-master-data-dto-contract-fixes.md
| | |____spec-33-transaction-dto-number-contract.md
| | |____spec-34-route-ribbon-canonical-map.md
| | |____spec-35-shared-runtime-hardening.md
| | |____spec-36-audit-12-ux-workflow-fixes.md
| | |____spec-37-audit-13-remediation.md
| |____prompt/
| | |____prompt-00-master-index.md
| | |____prompt-guardrails-audit-11-implementation.md
| | |____prompt-guardrails-audit-13-implementation.md
| | |____prompt-phase-24-remediation-foundation-router.md
| | |____prompt-phase-25-master-data-account-mapping-canonical.md
| | |____prompt-phase-26-accounting-foundation-opening-balance.md
| | |____prompt-phase-27-cash-bank-contract-reconciliation.md
| | |____prompt-phase-28-sales-transaction-contract.md
| | |____prompt-phase-29-ar-subledger-reports.md
| | |____prompt-phase-30-purchase-transaction-contract.md
| | |____prompt-phase-30-completion-agent.md
| | |____prompt-phase-31-ap-subledger-reports.md
| | |____prompt-phase-32-inventory-integrity-workflow.md
| | |____prompt-phase-33-fixed-assets-runtime-core.md
| | |____prompt-phase-34-fixed-assets-lifecycle-reports.md
| | |____prompt-phase-35-period-end-processing.md
| | |____prompt-phase-36-financial-operational-reports.md
| | |____prompt-phase-37-settings-access-dashboard-router.md
| | |____prompt-phase-38-cross-cutting-ux-accessibility-consistency.md
| | |____prompt-phase-39-full-regression-data-repair-audit-closure.md
| | |____prompt-phase-1A-project-setup.md
| | |____prompt-phase-1B-auth-pages.md
| | |____prompt-phase-1C-app-shell-layout.md
| | |____prompt-phase-1C-section-state-connection.md
| | |____prompt-phase-1D-shared-components.md
| | |____prompt-phase-1E-error-onboarding.md
| | |____prompt-phase-2-master-data.md
| | |____prompt-phase-3-sales.md
| | |____prompt-phase-4-purchase.md
| | |____prompt-phase-5-inventory.md
| | |____prompt-phase-6-accounting-reports.md
| | |____prompt-phase-7-dashboard-settings.md
| | |____prompt-phase-8-p0-contract-fixes.md
| | |____prompt-phase-9-settings-access-refactor.md
| | |____prompt-phase-10-fixed-assets.md
| | |____prompt-phase-11-opening-balance.md
| | |____prompt-phase-12-setup-wizard.md
| | |____prompt-phase-13-period-end.md
| | |____prompt-phase-14-master-data-dto-contract-fixes.md
| | |____prompt-phase-15-transaction-dto-number-contract.md
| | |____prompt-phase-16-route-ribbon-canonical-map.md
| | |____prompt-phase-17-shared-runtime-hardening.md
| | |____prompt-guardrails-audit-12-implementation.md
| | |____prompt-phase-18-reports-contract-hardening.md
| | |____prompt-phase-19-stock-balance-contract-fixes.md
| | |____prompt-phase-20-filter-and-table-bulk-workflow.md
| | |____prompt-phase-21-persistent-form-drafts.md
| | |____prompt-phase-22-select-date-edit-mode-ux.md
| | |____prompt-phase-23-tabs-ribbon-lint-cleanup.md
| |____tracking/
| | |____phase-30-completion-report.md
| | |____phase-31-completion-report.md
| | |____phase-33-completion-report.md
| | |____2026-06-16-route-tabs-datatable-fixes.md
| | |____2026-06-16-workspace-document-number-alias-fix.md
| |____struktur_frontend.md
|____eslint.config.js
|____index.html
|____package-lock.json
|____package.json
|____postcss.config.js
|____public/
| |____favicon.svg
| |____icons.svg
|____src/
| |____App.css
| |____App.tsx
| |____assets/
| | |____hero.png
| | |____react.svg
| | |____vite.svg
| | |____illustrations/
| | | |____login-illustration.svg
| |____components/
| | |____shared/
| | | |____PermissionGuard.tsx
| | | |____report/
| | | | |____HistoryParts.tsx
| | | | |____historyFormat.ts
| | | | |____PeriodFilter.tsx
| | | | |____periodLabel.ts
| | | |____print/
| | | | |____DocumentPrintDialog.tsx
| | | | |____TransactionDocumentPrint.tsx
| | | | |____printDocument.tsx
| | | | |____printHelpers.ts
| | | |____document/
| | | | |____ConfirmDialog.tsx
| | | | |____DeleteDocumentDialog.tsx
| | | | |____DocumentActionBar.tsx
| | | | |____DocumentLockedBanner.tsx
| | | | |____EditLockGate.tsx
| | | | |____documentEditPolicy.ts
| | | | |____DocumentStatusBadge.tsx
| | | | |____SystemGeneratedBadge.tsx
| | | | |____VoidConfirmDialog.tsx
| | | | |____useDuplicateReferenceConfirm.tsx
| | | | |____WarehousePickDialog.tsx
| | | | |____useInitialWarehouse.ts
| | | |____feedback/
| | | | |____EmptyState.tsx
| | | | |____ErrorBoundary.tsx
| | | | |____SessionWarningDialog.tsx
| | | | |____UnsavedFormsDialog.tsx
| | | |____form/
| | | | |____AmountInput.tsx
| | | | |____SettlementDiscountDialog.tsx
| | | | |____TransactionDateNotice.tsx
| | | | |____FieldError.tsx
| | | | |____FormField.tsx
| | | | |____FormSection.tsx
| | | | |____FormSummary.tsx
| | | | |____LineItemsTable.tsx
| | | | |____RecordNavButtons.tsx
| | | | |____SearchableSelect.tsx
| | | |____filter/
| | | | |____AmountRangeFilterSection.tsx
| | | | |____amountRangeUtils.ts
| | | | |____DateRangeFilterSection.tsx
| | | | |____ListSearchBar.tsx
| | | | |____MultiCheckboxFilter.tsx
| | | | |____MultiSelectModalFilter.tsx
| | | | |____dateRangeUtils.ts
| | | |____layout/
| | | | |____AppShell.tsx
| | | | |____FilterSidebar.tsx
| | | | |____FixedBottomBar.tsx
| | | | |____FormLayout.tsx
| | | | |____FormSaveActions.tsx
| | | | |____MobileNav.tsx
| | | | |____MobileSheet.tsx
| | | | |____PrimaryTabs.tsx
| | | | |____ReportZoomViewport.tsx
| | | | |____RibbonPanel.tsx
| | | | |____SecondaryTabs.tsx
| | | | |____SubscriptionWarningBadge.tsx
| | | | |____Topbar.tsx
| | | | |____AppearanceDialog.tsx
| | | | |____WorkspaceLayout.tsx
| | | |____table/
| | | | |____BulkActionBar.tsx
| | | | |____DataTable.tsx
| | | | |____ListExportButton.tsx
| | | | |____TablePagination.tsx
| | | | |____tableSort.ts
| | |____ui/
| | | |____alert-dialog.tsx
| | | |____alert.tsx
| | | |____badge.tsx
| | | |____button.tsx
| | | |____calendar.tsx
| | | |____checkbox.tsx
| | | |____dialog.tsx
| | | |____dropdown-menu.tsx
| | | |____form.tsx
| | | |____input.tsx
| | | |____label.tsx
| | | |____popover.tsx
| | | |____scroll-area.tsx
| | | |____select.tsx
| | | |____separator.tsx
| | | |____skeleton.tsx
| | | |____switch.tsx
| | | |____table.tsx
| | | |____tabs.tsx
| | | |____textarea.tsx
| | | |____toast.tsx
| | | |____toaster.tsx
| | | |____tooltip.tsx
| |____hooks/
| | |____use-toast.ts
| | |____useBulkVoid.ts
| | |____useCompanySession.ts
| | |____useCompanySettings.ts
| | |____useDocumentActions.ts
| | |____useEditLock.ts
| | |____useIsMobile.ts
| | |____useIsPrinting.ts
| | |____useListSort.ts
| | |____useOpenPrimaryTab.ts
| | |____usePermission.ts
| | |____usePersistentFormDraft.ts
| | |____useRecordFormNavigation.ts
| | |____useRecordSequence.ts
| | |____useRecordTab.ts
| | |____useSessionTimeout.ts
| | |____useSubscriptionStatus.ts
| | |____useTabFormState.ts
| | |____useToast.tsx
| | |____useUnsavedFormTracker.ts
| | |____useViewMode.ts
| |____index.css
| |____lib/
| | |____accountRef.ts
| | |____apiError.ts
| | |____companyScope.ts
| | |____appearance.ts
| | |____companySession.ts
| | |____constants.ts
| | |____editLocks.ts
| | |____exportXlsx.ts
| | |____formDraftStorage.ts
| | |____terbilang.ts
| | |____upgradeToast.tsx
| | |____utils.ts
| |____main.tsx
| |____modules/
| | |____admin/
| | | |____components/
| | | | |____ProductSubscriptionSection.tsx
| | | | |____ResetPasswordSection.tsx
| | | | |____StorageUsageSection.tsx
| | | | |____SubscriptionCycleSection.tsx
| | | |____hooks/
| | | | |____useClientUsers.ts
| | | | |____useDeletedCompanies.ts
| | | |____pages/
| | | | |____AdminClientFormPage.tsx
| | | | |____AdminClientsPage.tsx
| | | | |____AdminDeletedCompaniesPage.tsx
| | | | |____AdminLoginPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____clientSchema.ts
| | | |____services/
| | | | |____adminApi.ts
| | |____accounting/
| | | |____print/
| | | | |____journalPrint.ts
| | | |____components/
| | | | |____DocumentHistoryButton.tsx
| | | | |____JournalOriginNotice.tsx
| | | | |____PartyLineCells.tsx
| | | |____constants/
| | | | |____journalSourceTypes.ts
| | | |____hooks/
| | | | |____useControlAccounts.ts
| | | | |____useDocumentHistory.ts
| | | | |____useFiscalYear.ts
| | | | |____useJournalEntryList.ts
| | | | |____usePartyColumns.tsx
| | | | |____usePeriodEnd.ts
| | | |____lib/
| | | | |____partyLine.ts
| | | |____pages/
| | | | |____FiscalYearPage.tsx
| | | | |____JournalFormPage.tsx
| | | | |____JournalListPage.tsx
| | | | |____PeriodEndPage.tsx
| | | | |____PeriodLockPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____journalEntrySchema.ts
| | | |____services/
| | | | |____controlAccountApi.ts
| | | | |____documentHistoryApi.ts
| | | | |____fiscalYearApi.ts
| | | | |____journalEntryApi.ts
| | | | |____periodEndApi.ts
| | | | |____periodLockApi.ts
| | | |____types/
| | | | |____controlAccount.types.ts
| | | | |____fiscalYear.types.ts
| | | | |____journalEntry.types.ts
| | |____auth/
| | | |____components/
| | | | |____CreateCompanyDialog.tsx
| | | | |____DeleteCompanyDialog.tsx
| | | |____pages/
| | | | |____CompanyPickerPage.tsx
| | | | |____ForgotPasswordPage.tsx
| | | | |____LoginPage.tsx
| | | | |____ResetPasswordPage.tsx
| | | |____schemas/
| | | | |____companySchema.ts
| | | | |____loginSchema.ts
| | | | |____passwordSchemas.ts
| | | |____services/
| | | | |____authApi.ts
| | | | |____companyApi.ts
| | |____budget/
| | | |____components/
| | | | |____BudgetApprovalActions.tsx
| | | | |____BudgetConsolidationTable.tsx
| | | | |____BudgetLineEditor.tsx
| | | | |____BudgetStatusBadge.tsx
| | | | |____CashBudgetView.tsx
| | | | |____WorkspacePeriodsDialog.tsx
| | | | |____ProjectFinancialBlocks.tsx
| | | | |____ProjectTransactionsTable.tsx
| | | |____constants/
| | | | |____analysisPresets.ts
| | | | |____cashBudgetSections.ts
| | | |____hooks/
| | | | |____useBudgetAnalysis.ts
| | | | |____useBudgetSubmissions.ts
| | | | |____useBudgetVersions.ts
| | | | |____useCashBudget.ts
| | | | |____useProjectBudgetForProject.ts
| | | | |____useProjectFinancials.ts
| | | |____pages/
| | | | |____BudgetAnalysisPage.tsx
| | | | |____BudgetComparisonPage.tsx
| | | | |____BudgetDashboardPage.tsx
| | | | |____BudgetPeriodDetailPage.tsx
| | | | |____BudgetPeriodFormPage.tsx
| | | | |____BudgetPeriodListPage.tsx
| | | | |____BudgetSubmissionCreatePage.tsx
| | | | |____BudgetSubmissionListPage.tsx
| | | | |____BudgetSubmissionPage.tsx
| | | | |____BudgetVersionHistoryPage.tsx
| | | | |____CashBudgetPage.tsx
| | | | |____ProjectFinancialSummaryPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____budgetSchema.ts
| | | | |____budgetSubmissionSchema.ts
| | | |____services/
| | | | |____budgetApi.ts
| | | |____types/
| | | | |____budget.types.ts
| | |____cash-bank/
| | | |____components/WorkspaceDisbursementDetail.tsx
| | | |____components/workspace-disbursement/TrancheForms.tsx  # Formulir tahap pencairan, QC, penyelesaian dana muka, alasan
| | | |____pages/WorkspaceDisbursementPage.tsx
| | | |____services/workspaceDisbursementApi.ts
| | | |____print/
| | | | |____cashBankPrint.ts
| | | |____hooks/
| | | | |____useCashBankList.ts
| | | |____pages/
| | | | |____BankReconciliationFormPage.tsx
| | | | |____BankReconciliationListPage.tsx
| | | | |____BankTransferFormPage.tsx
| | | | |____BankTransferListPage.tsx
| | | | |____CashPaymentFormPage.tsx
| | | | |____CashPaymentListPage.tsx
| | | | |____CashReceiptFormPage.tsx
| | | | |____CashReceiptListPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____cashBankSchemas.ts
| | | |____services/
| | | | |____cashBankApi.ts
| | | |____types/
| | | | |____cashBank.types.ts
| | |____dashboard/
| | | |____components/
| | | | |____CashFlowChart.tsx
| | | | |____DashboardAlert.tsx
| | | | |____KpiCards.tsx
| | | | |____PendingDocumentAlerts.tsx
| | | | |____RecentActivity.tsx
| | | | |____OpeningBalanceAlert.tsx
| | | | |____SalesPurchaseChart.tsx
| | | | |____TaxReminderAlert.tsx
| | | |____hooks/
| | | | |____useDashboardData.ts
| | | |____pages/
| | | | |____DashboardPage.tsx
| | | |____services/
| | | | |____dashboardApi.ts
| | | |____types/
| | | | |____dashboard.types.ts
| | |____errors/
| | | |____ErrorPage.tsx
| | | |____MaintenancePage.tsx
| | | |____NetworkErrorPage.tsx
| | |____fixed-assets/
| | | |____components/
| | | | |____PendingAssetPurchases.tsx
| | | |____hooks/
| | | | |____useFixedAssetCategories.ts
| | | | |____useFixedAssetList.ts
| | | | |____useFixedAssetMutations.ts
| | | | |____usePendingAssetPurchases.ts
| | | |____pages/
| | | | |____FixedAssetCategoryPage.tsx
| | | | |____FixedAssetFormPage.tsx
| | | | |____FixedAssetListPage.tsx
| | | | |____reports/
| | | | | |____FixedAssetDepreciationReportPage.tsx
| | | | | |____FixedAssetDisposalsReportPage.tsx
| | | | | |____FixedAssetReconciliationReportPage.tsx
| | | | | |____FixedAssetRegisterReportPage.tsx
| | | | | |____FixedAssetReportTable.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____fixedAssetSchema.ts
| | | |____services/
| | | | |____fixedAssetApi.ts
| | | | |____fixedAssetCategoryApi.ts
| | | |____types/
| | | | |____fixedAsset.types.ts
| | |____imports/
| | | |____components/
| | | | |____SheetPicker.tsx
| | | |____hooks/
| | | | |____useImports.ts
| | | |____pages/
| | | | |____ImportPage.tsx
| | | |____routes.tsx
| | | |____services/
| | | | |____importsApi.ts
| | | |____stores/
| | | | |____useImportPresetStore.ts
| | | |____types/
| | | | |____imports.types.ts
| | |____inventory/
| | | |____print/
| | | | |____inventoryPrint.ts
| | | |____components/
| | | |____hooks/
| | | | |____useStockAdjustmentList.ts
| | | | |____useStockBalanceList.ts
| | | | |____useStockMovementList.ts
| | | | |____useStockOpnameList.ts
| | | |____pages/
| | | | |____StockAdjustmentFormPage.tsx
| | | | |____StockAdjustmentListPage.tsx
| | | | |____StockBalanceDetailPage.tsx
| | | | |____StockBalanceListPage.tsx
| | | | |____StockMovementFormPage.tsx
| | | | |____StockMovementListPage.tsx
| | | | |____StockOpnameFormPage.tsx
| | | | |____StockOpnameListPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____stockAdjustmentSchema.ts
| | | | |____stockMovementSchema.ts
| | | | |____stockOpnameSchema.ts
| | | |____services/
| | | | |____stockAdjustmentApi.ts
| | | | |____stockBalanceApi.ts
| | | | |____stockMovementApi.ts
| | | | |____stockOpnameApi.ts
| | | |____types/
| | | | |____stockAdjustment.types.ts
| | | | |____stockBalance.types.ts
| | | | |____stockMovement.types.ts
| | | | |____stockOpname.types.ts
| | |____master-data/
| | | |____components/
| | | | |____AccountMappingGroupedFields.tsx
| | | | |____AccountMappingImportDialog.tsx
| | | | |____AccountMappingResetButton.tsx
| | | | |____AccountPickerDialog.tsx
| | | |____constants/
| | | | |____accountMapping.ts
| | | |____hooks/
| | | | |____useAccountMappings.ts
| | | | |____useCoaList.ts
| | | | |____useKontakList.ts
| | | | |____useProdukList.ts
| | | | |____useSimpleLists.ts
| | | |____pages/
| | | | |____CoaFormPage.tsx
| | | | |____CoaListPage.tsx
| | | | |____DepartemenPage.tsx
| | | | |____GudangPage.tsx
| | | | |____KategoriProdukPage.tsx
| | | | |____KontakFormPage.tsx
| | | | |____KontakListPage.tsx
| | | | |____PaymentTermsPage.tsx
| | | | |____ProdukFormPage.tsx
| | | | |____ProdukListPage.tsx
| | | | |____ProjectBudgetTab.tsx
| | | | |____ProyekFormPage.tsx
| | | | |____ProyekPage.tsx
| | | | |____SatuanPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____coaSchema.ts
| | | | |____departemenSchema.ts
| | | | |____gudangSchema.ts
| | | | |____kategoriProdukSchema.ts
| | | | |____kontakSchema.ts
| | | | |____paymentTermsSchema.ts
| | | | |____produkSchema.ts
| | | | |____proyekSchema.ts
| | | | |____satuanSchema.ts
| | | |____services/
| | | | |____accountMappingApi.ts
| | | | |____coaApi.ts
| | | | |____departemenApi.ts
| | | | |____gudangApi.ts
| | | | |____kategoriProdukApi.ts
| | | | |____kontakApi.ts
| | | | |____paymentTermsApi.ts
| | | | |____produkApi.ts
| | | | |____proyekApi.ts
| | | | |____satuanApi.ts
| | | |____types/
| | | | |____accountMapping.types.ts
| | | | |____coa.types.ts
| | | | |____departemen.types.ts
| | | | |____gudang.types.ts
| | | | |____kategoriProduk.types.ts
| | | | |____kontak.types.ts
| | | | |____paymentTerms.types.ts
| | | | |____produk.types.ts
| | | | |____proyek.types.ts
| | | | |____satuan.types.ts
| | |____onboarding/
| | | |____components/
| | | | |____CoaImportDialog.tsx
| | | | |____CoaTemplateModal.tsx
| | | | |____MasterDataQuickAdd.tsx
| | | | |____ReturnToSetupBanner.tsx
| | | | |____WizardSidebar.tsx
| | | | |____steps/
| | | | | |____Step1CompanyInfo.tsx
| | | | | |____Step2TemplateCOA.tsx
| | | | | |____Step3AccountMapping.tsx
| | | | | |____Step4MasterData.tsx
| | | | | |____Step5OpeningBalance.tsx
| | | | | |____Step6Complete.tsx
| | | | | |____StepModuleSelection.tsx
| | | |____constants.ts
| | | |____hooks/
| | | | |____useSetupStatus.ts
| | | |____pages/
| | | | |____OnboardingPage.tsx
| | | |____schemas/
| | | | |____companyInfoSchema.ts
| | | |____services/
| | | | |____onboardingApi.ts
| | | |____types/
| | | | |____setup.types.ts
| | |____opening-balance/
| | | |____hooks/
| | | | |____useOpeningBalance.ts
| | | |____pages/
| | | | |____OpeningBalanceStatusPage.tsx
| | | |____routes.tsx
| | | |____services/
| | | | |____openingBalanceApi.ts
| | | |____types/
| | | | |____openingBalance.types.ts
| | |____purchase/
| | | |______tests__/
| | | | |____vendor-payment.spec.ts  # Playwright: alokasi, saldo dan cetak pembayaran vendor
| | | | |____sales-receipt.spec.ts  # Playwright: nomor faktur dan filter akun kas di form Penerimaan Penjualan
| | | |____print/
| | | | |____purchasePrint.ts
| | | |____components/
| | | | |____VendorDepositAllocationDialog.tsx
| | | |____hooks/
| | | | |____useApData.ts
| | | | |____useGoodsReceiptList.ts
| | | | |____usePurchaseOrderList.ts
| | | | |____usePurchaseRequestList.ts
| | | | |____usePurchaseReturnList.ts
| | | | |____useVendorBillList.ts
| | | | |____useVendorDepositList.ts
| | | | |____useVendorPaymentList.ts
| | | |____pages/
| | | | |____ApAgingPage.tsx
| | | | |____ApReconciliationPage.tsx
| | | | |____ApSummaryPage.tsx
| | | | |____BillLedgerPage.tsx
| | | | |____GoodsReceiptFormPage.tsx
| | | | |____GoodsReceiptListPage.tsx
| | | | |____PurchaseOrderFormPage.tsx
| | | | |____PurchaseOrderListPage.tsx
| | | | |____PurchaseRequestFormPage.tsx
| | | | |____PurchaseRequestListPage.tsx
| | | | |____PurchaseReturnFormPage.tsx
| | | | |____PurchaseReturnListPage.tsx
| | | | |____VendorBillFormPage.tsx
| | | | |____VendorBillListPage.tsx
| | | | |____VendorDepositFormPage.tsx
| | | | |____VendorDepositListPage.tsx
| | | | |____VendorLedgerPage.tsx
| | | | |____VendorPaymentFormPage.tsx
| | | | |____VendorPaymentListPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____goodsReceiptSchema.ts
| | | | |____purchaseOrderSchema.ts
| | | | |____purchaseRequestSchema.ts
| | | | |____purchaseReturnSchema.ts
| | | | |____vendorBillSchema.ts
| | | | |____vendorDepositSchema.ts
| | | | |____vendorPaymentSchema.ts
| | | |____services/
| | | | |____apApi.ts
| | | | |____goodsReceiptApi.ts
| | | | |____purchaseOrderApi.ts
| | | | |____purchaseRequestApi.ts
| | | | |____purchaseReturnApi.ts
| | | | |____vendorBillApi.ts
| | | | |____purchaseTaxAmounts.ts
| | | | |____vendorBillAdapter.ts
| | | | |____vendorBillSourceApi.ts
| | | | |____vendorDepositApi.ts
| | | | |____vendorPaymentApi.ts
| | | |____types/
| | | | |____ap.types.ts
| | | | |____goodsReceipt.types.ts
| | | | |____purchaseOrder.types.ts
| | | | |____purchaseRequest.types.ts
| | | | |____purchaseReturn.types.ts
| | | | |____vendorBill.types.ts
| | | | |____vendorDeposit.types.ts
| | | | |____vendorPayment.types.ts
| | |____reports/
| | | |____components/
| | | | |____ReportCompactBar.tsx
| | | | |____IncomeVatDifferenceDocuments.tsx
| | | | |____UntaxedReasonDialog.tsx
| | | | |____VatSumRow.tsx
| | | | |____ReportDomainPanel.tsx
| | | | |____ReportParameterModal.tsx
| | | | |____PeriodSelector.tsx
| | | | |____SavedReportsPanel.tsx
| | | | |____SaveReportButton.tsx
| | | | |____ReportToolButton.tsx
| | | | |____PageSetupControl.tsx
| | | | |____ReportPrintToolbar.tsx
| | | | |____ReportPrintDocument.tsx
| | | | |____ReportPrintSection.tsx
| | | | |____TrialBalanceTable.tsx
| | | | |____ReportExportButton.tsx
| | | |____constants/
| | | | |____reportCategories.ts
| | | | |____reportPermissions.ts
| | | | |____reportDomainIcons.ts
| | | | |____reportKeyRoutes.ts
| | | | |____pageSizes.ts
| | | |____stores/
| | | | |____useReportPageSetupStore.ts
| | | |____hooks/
| | | | |____useSavedReports.ts
| | | | |____useInitialReportParams.ts
| | | | |____useReportParams.ts
| | | | |____useReportFilterSummary.ts
| | | |____pages/
| | | | |____ApAgingReportPage.tsx
| | | | |____ApOutstandingReportPage.tsx
| | | | |____ApVendorSummaryPage.tsx
| | | | |____ArAgingReportPage.tsx
| | | | |____ArCustomerSummaryPage.tsx
| | | | |____ArOutstandingReportPage.tsx
| | | | |____AccountLedgerPage.tsx
| | | | |____BalanceSheetPage.tsx
| | | | |____CashFlowPage.tsx
| | | | |____CashFlowDirectReportPage.tsx
| | | | |____CashFlowDepartmentReportPage.tsx
| | | | |____CashByInvoicePeriodReportPage.tsx
| | | | |____CashBasisIncomeReportPage.tsx
| | | | |____AccrualCashBridgePage.tsx
| | | | |____InvoiceSettlementReportPage.tsx
| | | | |____RetainedEarningsReportPage.tsx
| | | | |____EquityChangesReportPage.tsx
| | | | |____ProfitLossMultiPeriodPage.tsx
| | | | |____BalanceSheetMultiPeriodPage.tsx
| | | | |____OutputVatReportPage.tsx
| | | | |____IncomeVatDifferencePage.tsx
| | | | |____InputVatReportPage.tsx
| | | | |____EfakturExportPage.tsx
| | | | |____FinancialSummaryPage.tsx
| | | | |____GeneralLedgerPage.tsx
| | | | |____JournalListReportPage.tsx
| | | | |____InventoryAnalysisPage.tsx
| | | | |____InventoryAgingReportPage.tsx
| | | | |____OpnameWorksheetReportPage.tsx
| | | | |____ProductHistoryReportPage.tsx
| | | | |____ProfitLossPage.tsx
| | | | |____ReconciliationPage.tsx
| | | | |____CashBankStatementPage.tsx
| | | | |____FixedAssetDepreciationReportPage.tsx
| | | | |____FixedAssetDisposalsReportPage.tsx
| | | | |____FixedAssetReconciliationReportPage.tsx
| | | | |____FixedAssetRegisterReportPage.tsx
| | | | |____SalesByCustomerReportPage.tsx
| | | | |____SalesByProductReportPage.tsx
| | | | |____SalesSummaryReportPage.tsx
| | | | |____PurchaseByProductReportPage.tsx
| | | | |____PurchaseByVendorReportPage.tsx
| | | | |____PurchaseSummaryReportPage.tsx
| | | | |____ReportCategoryPage.tsx
| | | | |____ReportListPage.tsx
| | | | |____SavedReportsPage.tsx
| | | | |____legacy/
| | | | | |____ReportIndexPage.legacy.tsx
| | | | |____StockReportPage.tsx
| | | | |____TrialBalancePage.tsx
| | | |____routes.tsx
| | | |____services/
| | | | |____reportsApi.ts
| | | | |____savedReportsApi.ts
| | | |____types/
| | | | |____reports.types.ts
| | |____sales/
| | | |____print/
| | | | |____salesPrint.ts
| | | |____components/
| | | | |____DepositAllocationDialog.tsx
| | | | |____SourceDocumentPicker.tsx
| | | |____hooks/
| | | | |____useArData.ts
| | | | |____useCustomerDepositList.ts
| | | | |____useDeliveryOrderList.ts
| | | | |____useProformaList.ts
| | | | |____useQuotationList.ts
| | | | |____useSalesInvoiceList.ts
| | | | |____useSalesOrderList.ts
| | | | |____useSalesReceiptList.ts
| | | | |____useSalesReturnList.ts
| | | |____pages/
| | | | |____ArAgingPage.tsx
| | | | |____ArReconciliationPage.tsx
| | | | |____ArSummaryPage.tsx
| | | | |____CustomerDepositFormPage.tsx
| | | | |____CustomerDepositListPage.tsx
| | | | |____CustomerLedgerPage.tsx
| | | | |____DeliveryOrderFormPage.tsx
| | | | |____DeliveryOrderListPage.tsx
| | | | |____InvoiceLedgerPage.tsx
| | | | |____ProformaFormPage.tsx
| | | | |____ProformaListPage.tsx
| | | | |____QuotationFormPage.tsx
| | | | |____QuotationListPage.tsx
| | | | |____SalesInvoiceFormPage.tsx
| | | | |____SalesInvoiceListPage.tsx
| | | | |____SalesOrderFormPage.tsx
| | | | |____SalesOrderListPage.tsx
| | | | |____SalesReceiptFormPage.tsx
| | | | |____SalesReceiptListPage.tsx
| | | | |____SalesReturnFormPage.tsx
| | | | |____SalesReturnListPage.tsx
| | | |____routes.tsx
| | | |____schemas/
| | | | |____customerDepositSchema.ts
| | | | |____deliveryOrderSchema.ts
| | | | |____proformaSchema.ts
| | | | |____quotationSchema.ts
| | | | |____salesInvoiceSchema.ts
| | | | |____salesOrderSchema.ts
| | | | |____salesReceiptSchema.ts
| | | | |____salesReturnSchema.ts
| | | |____services/
| | | | |____arApi.ts
| | | | |____customerDepositApi.ts
| | | | |____deliveryOrderApi.ts
| | | | |____proformaApi.ts
| | | | |____quotationApi.ts
| | | | |____salesDocumentAdapter.ts
| | | | |____salesInvoiceApi.ts
| | | | |____salesOrderApi.ts
| | | | |____salesReceiptApi.ts
| | | | |____salesReturnApi.ts
| | | | |____sourceDocumentApi.ts
| | | |____types/
| | | | |____ar.types.ts
| | | | |____customerDeposit.types.ts
| | | | |____deliveryOrder.types.ts
| | | | |____proforma.types.ts
| | | | |____quotation.types.ts
| | | | |____salesInvoice.types.ts
| | | | |____salesOrder.types.ts
| | | | |____salesReceipt.types.ts
| | | | |____salesReturn.types.ts
| | |____settings/
| | | |____components/
| | | | |____PermissionMatrix.tsx
| | | |____constants/
| | | | |____transactionEditMode.ts
| | | |____hooks/
| | | | |____useAccessManagement.ts
| | | | |____useCompanySettings.ts
| | | | |____usePostingSteps.ts
| | | | |____useTransactionDateCheck.ts
| | | | |____useTransactionEditMode.ts
| | | |____pages/
| | | | |____AccessAuditPage.tsx
| | | | |____AcceptInvitationPage.tsx
| | | | |____AccountingPeriodPage.tsx
| | | | |____AccountMappingSettingsPage.tsx
| | | | |____CompanySettingsPage.tsx
| | | | |____InvitationsPage.tsx
| | | | |____MyPreferencesPage.tsx
| | | | |____TransactionSettingsPage.tsx
| | | | |____UsersPage.tsx
| | | |____routes.tsx
| | | |____services/
| | | | |____accessApi.ts
| | | | |____companySettingsApi.ts
| | | |____types/
| | | | |____access.types.ts
| | | | |____settings.types.ts
| |____router/
| | |____guards.tsx
| | |____index.tsx
| | |____moduleConfig.ts
| | |____moduleIcons.ts
| | |____placeholders.tsx
| | |____legacy/
| | | |____reportsRibbon.legacy.ts
| |____services/
| | |____adminHttp.ts
| | |____editLockApi.ts
| | |____http.ts
| |____stores/
| | |____useAdminAuthStore.ts
| | |____useAuthStore.ts
| | |____useAppearanceStore.ts
| | |____useCompanyStore.ts
| | |____useTabStore.ts
| | |____useUnsavedFormsStore.ts
| |____types/
| | |____admin.types.ts
| | |____api.types.ts
| | |____auth.types.ts
| | |____common.types.ts
|____tailwind.config.ts
|____tsconfig.app.json
|____tsconfig.json
|____tsconfig.node.json
|____playwright.config.ts  # Chromium preview untuk tes browser pembayaran
|____vite.config.ts
|____dist/  # generated build output, ignore for normal navigation
|____node_modules/  # dependency tree, ignore for normal navigation
```

## Catatan

- Tree ini mengikuti isi folder frontend saat ini.
- `dist/` dan `node_modules/` memang ada, tetapi tidak perlu dibuka saat mencari source.
- Jika ada file baru, update peta ini dulu supaya agent lain bisa baca satu file ini saja.

### Shared baru (sorting daftar, nominal, void massal)

| File | Fungsi | Dipakai bersama |
|---|---|---|
| `components/shared/table/tableSort.ts` | Tipe `SortState` + siklus asc→desc→default dan mapping ke `sort_by`/`sort_direction` | `DataTable`, `useListSort` |
| `hooks/useListSort.ts` | State sorting halaman daftar; hasilnya disebar ke params query | `DataTable.sort` / `onSortChange` |
| `shared/document/EditLockGate.tsx` + `hooks/useEditLock.ts` + `lib/editLocks.ts` + `services/editLockApi.ts` | Kunci formulir: yang membuka lebih dulu mengedit, pengguna lain hanya membaca. Kunci mengikuti tab yang terbuka, bukan komponen halaman | `AppShell`; dibaca `FormLayout`, `DocumentActionBar`, `FormSaveActions`, `useRecordFormNavigation`, `usePersistentFormDraft`, `SearchableSelect` |
| `shared/document/UntaxedReasonInput.tsx` | Alasan faktur tanpa PPN (boleh dikosongkan) dengan pilihan cepat | `DocumentTaxField` di Faktur Penjualan, `UntaxedReasonDialog` di laporan Selisih PPN dan PPh |
| `hooks/useBulkVoid.ts` | Alur void massal: saring dokumen eligible, konfirmasi, `allSettled`, rangkuman toast | `BulkActionBar`, `VoidConfirmDialog` |
| `lib/exportXlsx.ts` | Penulis .xlsx satu-sheet tanpa dependency (ZIP store + SpreadsheetML); `toExcelDate()`/`toExcelNumber()` menormalkan nilai backend jadi tanggal & angka asli | `ListExportButton`, `ReportExportButton`, `BudgetAnalysisPage` |
| `components/shared/auth/AuthCard.tsx` | Kartu satu kolom untuk layar di luar login: lupa/atur ulang kata sandi dan terima undangan | `ForgotPasswordPage`, `ResetPasswordPage`, `AcceptInvitationPage` |
| `components/shared/print/DocumentPrintDialog.tsx` | Dialog pratinjau cetak dokumen transaksi: pilihan kertas A4 / setengah A4, kop dari `/settings/company/letterhead`, lalu cetak lewat `printDocument` | Semua form dokumen yang punya izin `*.print` |
| `components/shared/print/TransactionDocumentPrint.tsx` | Tata letak cetak generik (kop, judul+nomor, pihak lawan, info, tabel baris, total, terbilang, catatan, tanda tangan, cap DRAFT/VOID). Komponen murni karena juga dirender di iframe | `DocumentPrintDialog`; data dari fungsi `modules/*/print/*Print.ts` |
| `components/shared/print/printDocument.tsx` | Mencetak node React lewat iframe tersembunyi (salin stylesheet, `@page` A4 / A5 landscape) supaya hasil cetak tidak terpotong layout halaman | `DocumentPrintDialog` |
| `lib/terbilang.ts` | Nominal rupiah dalam kata Indonesia untuk kwitansi/bukti kas | Pemetaan cetak dokumen |
| `lib/accountRef.ts` | Menyamakan akun COA dari backend (`account_code`/`account_name`) ke `code`/`name` supaya form dan cetakan menampilkan nama akun, bukan "#ID" | `cashBankApi`, `customerDepositApi`, `salesReceiptApi` |
| `lib/selectLabelCache.ts` | Ingatan label pilihan `SearchableSelect` (prop `cacheKey`) per perusahaan, supaya draft yang dipulihkan setelah pindah tab tidak menampilkan "#ID" | `SearchableSelect` |
| `components/shared/document/useSourceDocuments.tsx` | Hook "ambil dari dokumen sebelumnya" di form buat-baru: cek dokumen sumber yang masih terbuka, tampilkan notifikasi melayang (Ya → modal pemilih, Tidak → isi manual), dan sediakan `open`/`available` untuk tombol "Ambil dari Dokumen" di header. Form Faktur Penjualan dan Faktur Pembelian memberi `partyId` (pelanggan/pemasok yang dipilih): notifikasi baru muncul setelah pihaknya dipilih, hanya menawarkan dokumen milik pihak itu (daftar sumber disaring lewat `customer_id`/`vendor_id`), dan ditawarkan lagi bila pihaknya diganti. Di layar HP (< 768 px) tanpa lapisan melayang: banner dan panel pemilih tampil di dalam halaman lewat `inline` (diletakkan di atas isi form) | Semua form buat-baru Penjualan dan Pembelian yang punya dokumen sumber |
| `components/shared/document/ReturnRefundSection.tsx` | Bagian "Pengembalian Dana" di halaman Retur Penjualan/Pembelian yang sudah diposting: menunjukkan uang yang belum dikembalikan (kelebihan bayar akibat retur dari faktur/tagihan yang sudah dibayar), mencatat uang keluar ke pelanggan atau masuk dari pemasok lewat dialog (tanggal, akun kas/bank, jumlah maksimum, catatan), daftar riwayat, dan pembatalan dengan alasan. Tidak tampil bila tidak ada kelebihan bayar dan belum ada catatan | `SalesReturnFormPage`, `PurchaseReturnFormPage` |
| `components/shared/document/DepositRefundDialog.tsx` | Dialog "Refund Sisa" uang muka: tanggal uang keluar/masuk (tidak boleh sebelum tanggal uang muka), akun kas/bank (bawaan akun uang muka), jumlah maksimum sisa, catatan. RHF + Zod | `CustomerDepositFormPage`, `VendorDepositFormPage` |
| `components/shared/document/DepositUsageSection.tsx` | Daftar pemakaian satu uang muka (faktur/tagihan dan refund) dengan tombol "Batal Pakai" dan "Batalkan Refund" per baris, beralasan. Tidak tampil bila belum dipakai | `CustomerDepositFormPage`, `VendorDepositFormPage` |
| `types/deposit.types.ts` | Tipe baris pemakaian dan refund uang muka, dipakai bersama oleh penjualan dan pembelian | dialog, bagian, dan service uang muka |
| `components/shared/document/useDocumentTax.ts` | Pajak satu dokumen: PPN menurut Jenis PPN tiap produk (dicentang) atau Pajak% manual per baris, harga belum/sudah termasuk PPN (isian awal dari kontak), total pajak, dan payload simpan | form Penawaran, Pesanan, Faktur Sementara, Faktur Penjualan, Pesanan Pembelian, Faktur Pembelian |
| `components/shared/document/DocumentTaxField.tsx` | Centang "Kena PPN" di header dokumen, lalu pilihan harga belum/sudah termasuk PPN untuk seluruh dokumen | keenam form di atas |
| `lib/tax.ts`, `types/tax.types.ts` | Tarif yang berlaku pada satu tanggal, PPN di dalam harga, format persen, dan tipe pajak | form dokumen, tab Pajak |
| `modules/purchase/services/purchaseTaxAmounts.ts` | Subtotal, diskon, dan pajak dokumen pembelian dari kolom backend, termasuk bila harganya sudah termasuk PPN | `purchaseOrderAdapter`, `vendorBillAdapter` |
| `modules/settings/components/TaxSettingsTab.tsx` | Tab Pajak di Pengaturan Perusahaan: hanya status PKP | `CompanySettingsPage` |
| `modules/master-data/components/TaxRatesDialog.tsx`, `TaxDialog.tsx` | Dialog jenis PPN dan tarif bertanggal, dibuka dari data produk | `ProductTaxSection` |
| `modules/master-data/components/ProductTaxSection.tsx` | Jenis PPN produk (biasa, barang mewah, LPG 3 kg) dan daftar harga acuan (HJE) bertanggal | `ProdukFormPage` |
| `modules/settings/services/taxApi.ts`, `hooks/useTaxes.ts` | API dan hook daftar tarif PPN | tab Pajak, `useDocumentTax` |
| `modules/tax/pages/TaxProfilePage.tsx`, `TaxRulesPage.tsx` | Menu Pajak (add-on): layar mengaktifkan add-on, profil pajak perusahaan, status akun pajak, dan daftar tarif pajak penghasilan | `modules/tax/routes.tsx` |
| `modules/tax/pages/TaxSetupPage.tsx` | Panduan Mulai: yang perlu diisi supaya pajak setahun penuh bisa dihitung, dengan status dan tombol ke halamannya | `modules/tax/routes.tsx` |
| `modules/tax/components/TaxAddonState.tsx` | Layar sebelum add-on dibeli, dan keterangan masa aktifnya | `TaxProfilePage`, `TaxSetupPage` |
| `modules/tax/components/TaxYearSelect.tsx`, `hooks/useTaxYear.ts` | Pilihan tahun pajak, sama di semua halaman Pajak | halaman modul Pajak |
| `modules/tax/hooks/useTaxProfile.ts`, `services/taxProfileApi.ts`, `schemas/taxProfileSchema.ts`, `types/tax.types.ts` | API, hook, validasi, dan tipe add-on Pajak. `useTaxProfile` memuat ulang izin bila status add-on berubah | halaman modul Pajak |
| `modules/tax/pages/UmkmTaxPage.tsx`, `UmkmTaxMonthPage.tsx` | PPh final UMKM 0,5%: omzet, pajak, dan setoran setahun; lalu satu bulan dengan asal angka, posting, dan setorannya | `modules/tax/routes.tsx` |
| `modules/tax/components/UmkmCalculationSteps.tsx`, `TurnoverBreakdownList.tsx`, `UmkmStatusBadge.tsx`, `UmkmProblemState.tsx`, `umkmLabels.ts` | Rumus langkah demi langkah dengan dasar hukum, daftar pendapatan yang ikut dan tidak ikut dihitung, status bulan, dan teksnya | halaman PPh Final UMKM |
| `modules/tax/components/TaxDialog.tsx`, `UmkmYearDialog.tsx`, `UmkmMonthDialogs.tsx` | Kerangka dialog modul Pajak, pengaturan omzet dan akun, isian tambahan, dan catat setoran | halaman PPh Final UMKM |
| `modules/tax/components/UmkmSettledDialog.tsx` | Menandai bulan yang PPh finalnya sudah dibayar sebelum memakai menu Pajak | halaman PPh Final UMKM |
| `modules/tax/hooks/useUmkmTax.ts`, `services/umkmTaxApi.ts`, `schemas/umkmTaxSchema.ts`, `types/umkmTax.types.ts`, `lib/taxFormat.ts` | API, hook, validasi, tipe PPh final UMKM, dan format nilai aturan serta nama bulan | modul Pajak |
| `modules/tax/pages/WithholdingPage.tsx`, `components/WithholdingProofDialog.tsx` | Bukti Potong PPh: yang kita potong dan harus disetor, yang dipotong pelanggan, dan nomor buktinya | `modules/tax/routes.tsx` |
| `modules/tax/components/CoretaxExportDialog.tsx`, `lib/downloadText.ts` (di `src/lib`) | Memeriksa bukti potong sebulan, memilih kode objek pajak, dan mengunduh XML untuk Coretax | `WithholdingPage` |
| `modules/tax/components/WithholdingDialog.tsx`, `hooks/useWithholding.ts`, `lib/withholding.ts`, `services/withholdingApi.ts`, `types/withholding.types.ts` | Sel dan dialog potong PPh dengan rumusnya, pilihan jenis menurut tanggal, API, dan tipe | `CashPaymentFormPage`, `SalesReceiptFormPage`, `WithholdingPage` |
| `modules/tax/pages/TaxCalendarPage.tsx`, `components/TaxFilingDialog.tsx` | Kalender Pajak: yang harus disetor dan dilaporkan, tenggat, catat setoran semua jenis PPh, dan tanda sudah lapor | `modules/tax/routes.tsx` |
| `modules/tax/hooks/useTaxCalendar.ts`, `services/taxCalendarApi.ts`, `types/taxCalendar.types.ts`, `lib/taxCalendar.ts` | API, hook, tipe, dan teks Kalender Pajak | `TaxCalendarPage`, `TaxReminderAlert` |
| `modules/dashboard/components/TaxReminderAlert.tsx`, `DashboardAlert.tsx` | Pengingat tenggat pajak di Dashboard, dan kotak peringatan bersama | `DashboardPage`, `OpeningBalanceAlert` |
| `modules/tax/components/TaxPaymentDialog.tsx`, `TaxPaymentList.tsx`, `schemas/taxPaymentSchema.ts` | Catat, daftar, dan batalkan setoran pajak, sama untuk semua jenis pajak | PPh Final UMKM, PPh Badan, Bukti Potong PPh |
| `modules/tax/pages/CorporateTaxPage.tsx`, `components/CorporateSummaryTab.tsx`, `InstallmentTab.tsx`, `FiscalTables.tsx` | PPh Badan tarif umum setahun: hitungan, koreksi per akun, penyusutan menurut pajak, dan angsuran PPh 25 | `modules/tax/routes.tsx` |
| `modules/tax/components/CorporateDialogs.tsx`, `FiscalChoiceDialogs.tsx`, `CorporateCalculationSteps.tsx` | Dialog isian tambahan, angsuran, rugi tahun lalu, koreksi dan kredit manual, perlakuan pajak akun dan aset, serta langkah hitungannya | halaman PPh Badan |
| `modules/tax/components/TaxSteps.tsx`, `TaxProblemState.tsx` | Daftar langkah hitungan, peraturan yang dipakai, hal yang perlu dicek, dan layar saat Profil Pajak belum cocok | PPh Final UMKM, PPh Badan |
| `modules/tax/hooks/useCorporateTax.ts`, `services/corporateTaxApi.ts`, `schemas/corporateTaxSchema.ts`, `types/corporateTax.types.ts`, `lib/corporateTax.ts` | API, hook, validasi, tipe, dan teks PPh Badan | halaman PPh Badan, Kalender Pajak |
| `modules/tax/pages/PayrollTaxPage.tsx`, `PayrollTaxMonthPage.tsx` | PPh 21 Karyawan: gaji dan pajak setahun, daftar karyawan, lalu satu bulan dengan gaji per orang, posting, dan setorannya | `modules/tax/routes.tsx` |
| `modules/tax/components/PayrollEmployeeTable.tsx`, `PayrollEmployeeDialog.tsx`, `PayrollLineDialog.tsx`, `PayrollCalculationDialog.tsx`, `PayrollPostDialog.tsx`, `PayrollImportDialog.tsx`, `PayrollStatusBadge.tsx` | Daftar dan data pajak karyawan, isian gaji satu orang, rumus pajaknya, pilihan jurnal saat posting, isi gaji lewat Excel, dan status bulan | halaman PPh 21 Karyawan |
| `modules/tax/hooks/usePayrollTax.ts`, `services/payrollTaxApi.ts`, `schemas/payrollTaxSchema.ts`, `types/payrollTax.types.ts`, `lib/payrollTax.ts` | API, hook, validasi, tipe, label, dan langkah hitungan PPh 21 | halaman PPh 21 Karyawan, Kalender Pajak |
| `lib/downloadApiFile.ts` | Mengunduh berkas (Excel) dari API dengan token dan perusahaan aktif | PPh Badan, PPh 21 Karyawan |
| `modules/admin/components/ProductSubscriptionSection.tsx` | Langganan produk selain paket akuntansi di halaman client admin: Finlite Kasir dan add-on Pajak (termasuk masa coba) | `AdminClientFormPage` |
| `components/shared/document/ReturnSourceStart.tsx` | Layar awal Retur Penjualan/Pembelian baru: retur tidak punya form kosong, pengguna memilih dokumen sumber (faktur/tagihan, pengiriman/penerimaan) lewat `useSourceDocuments`, pemilih terbuka otomatis sekali, dan ada pesan bila belum ada dokumen yang bisa diretur | `SalesReturnFormPage`, `PurchaseReturnFormPage` |
| `components/shared/form/TransactionDateNotice.tsx` | Peringatan kuning di bawah isian tanggal bila tanggalnya ditolak atau perlu perhatian (periode terkunci, di luar tahun buku), dibaca dari `useTransactionDateCheck` | Enam form dokumen (Faktur/Retur Penjualan, Faktur/Retur Pembelian, Penyesuaian Stok, Jurnal) |
| `modules/settings/hooks/usePostingSteps.ts` | Menentukan tombol Approve dan Post yang tampil menurut mode persetujuan perusahaan dan status dokumen | Enam form dokumen yang sama |
| `modules/fixed-assets/components/PendingAssetPurchases.tsx` | Pengingat "Belum menjadi kartu aset" dengan tombol Buat Kartu Aset (`/fixed-assets/create?line=<id baris faktur>`) | Faktur Pembelian, Daftar Aset |
| `components/shared/document/useDuplicateReferenceConfirm.tsx` | Hook konfirmasi Nomor Bukti (`external_reference`) yang sudah dipakai untuk kontak yang sama. `submit` membungkus pengiriman form: bila backend membalas 409 `EXTERNAL_REFERENCE_DUPLICATE`, pengguna ditanya dulu lalu isian dikirim ulang dengan `confirm_duplicate_reference`. `dialog` dirender di halaman | Faktur Penjualan, Penerimaan Penjualan, Penerimaan Lainnya, Pembayaran Lainnya |
| `components/shared/filter/AmountRangeFilterSection.tsx` | Saringan nominal terendah dan tertinggi di `FilterSidebar`, ditunda sampai pengguna berhenti mengetik. Parameternya dibuat `amountRangeParams()` dari `amountRangeUtils.ts` (`amount_min`, `amount_max`) | Daftar faktur penjualan dan pembelian, pembayarannya, dan dokumen Kas & Bank |
| `components/shared/document/useBulkDelete.tsx` | Hook aksi massal "Hapus Terpilih" untuk halaman daftar dokumen: menyaring baris terpilih dengan aturan mode Lock/Open (`useTransactionEditMode().canChange`), membuka `DeleteDocumentDialog` (alasan hanya bila dokumen sudah berefek), memanggil mutasi `remove` per dokumen, lalu menampilkan ringkasan berhasil/gagal (alasan penolakan backend ikut ditampilkan). Mengembalikan `action` untuk `bulkActions` dan `dialog` untuk dirender | Semua halaman daftar dokumen (Penjualan, Pembelian, Kas & Bank, Persediaan, Jurnal) |
| `components/shared/document/SourceDocumentDialogs.tsx` | `SourceNotification` (kartu melayang, atau banner di halaman bila `inline`) dan `SourceDocumentDialog` (modal, atau panel di halaman bila `inline`: jenis sumber, cari, pilih dokumen, pratinjau baris, buat dokumen lewat endpoint `from-...` lalu buka tabnya) | `useSourceDocuments` |
| `components/shared/document/sourceDocumentText.ts` | Helper teks ringkasan sumber (nama, jumlah, penyambung kalimat) | `useSourceDocuments`, `SourceDocumentDialogs` |
| `components/shared/document/sourceConvert.ts` | Tipe `SourceConvertOption` dan helper nomor dokumen untuk daftar sumber | `purchaseSourceApi`, `salesSourceApi`, `useSourceDocuments` |
| `components/shared/document/createdDocumentMessage.ts` | Pesan sesudah dokumen lanjutan dibuat dari dokumen lain: draft atau langsung diposting, sesuai status dari backend | `SalesInvoiceFormPage`, `DeliveryOrderFormPage`, `VendorBillFormPage`, `GoodsReceiptFormPage`, `PurchaseOrderFormPage`, `SalesOrderFormPage` |
| `components/shared/document/WarehousePickDialog.tsx` | Menanyakan gudang sebelum Penerimaan atau Pengiriman Barang dibuat dari pesanan. Penolakan server tampil di kolom gudang | `PurchaseOrderFormPage`, `SalesOrderFormPage` |
| `components/shared/document/useInitialWarehouse.ts` | Gudang yang terisi lebih dulu: gudang default atau satu-satunya gudang aktif | `WarehousePickDialog`, `SourceDocumentDialogs` |
| `modules/purchase/services/purchaseSourceApi.ts` | Daftar sumber Pembelian: Permintaan Pembelian → Pesanan Pembelian (wajib pemasok), Pesanan Pembelian → Penerimaan Barang, Pesanan/Penerimaan Barang → Faktur Pembelian, Faktur/Penerimaan Barang → Retur | Form Pesanan Pembelian, Penerimaan Barang, Faktur Pembelian, Retur Pembelian |
| `modules/sales/services/salesSourceApi.ts` | Daftar sumber Penjualan: Penawaran → Pesanan Penjualan, Pesanan → Pengiriman/Faktur Sementara/Faktur Penjualan, Pengiriman/Faktur Sementara → Faktur Penjualan, Faktur/Pengiriman → Retur | Form Pesanan Penjualan, Pengiriman Barang, Faktur Sementara, Faktur Penjualan, Retur Penjualan |
| `components/shared/report/PeriodFilter.tsx` | Filter tanggal laporan riwayat piutang/utang: Dari/Sampai plus pintasan Bulan ini, Tahun ini, Semua | Riwayat Piutang dan Riwayat Utang (per faktur dan per pelanggan/pemasok) |
| `components/shared/report/periodLabel.ts` | `periodLabel` untuk label periode di lembar cetak | Halaman riwayat piutang/utang |
| `components/shared/report/HistoryParts.tsx` | `HistorySummaryCards`, `HistoryOpeningRow` (baris Saldo awal, sejajar dengan kolom Keterangan yang disembunyikan di HP), `HistoryMoney` | Halaman riwayat piutang/utang |
| `components/shared/report/historyFormat.ts` | `balanceText` (saldo negatif = lebih bayar) dan `paymentState` (label Lunas / Dibayar sebagian / Lewat jatuh tempo / Belum dibayar) | Halaman riwayat piutang/utang |
| `modules/sales/pages/CustomerLedgerPage.tsx` | Riwayat Piutang per Pelanggan: tampilan **Per Faktur** (`GET /sales/ar/customers/{id}/invoice-history`: tiap faktur dengan pembayaran, uang muka, retur, dibayar berapa kali, sisa; opsi hanya yang belum lunas) dan **Urut Tanggal** (buku besar dengan saldo berjalan). Dengan tanggal awal, baris Saldo awal membawa sisa sebelum periode | Laporan > Piutang |
| `modules/purchase/pages/VendorLedgerPage.tsx` | Riwayat Utang per Pemasok: tampilan **Per Faktur** (`GET /purchase/ap/vendors/{id}/bill-history`: tiap faktur pembelian dengan pembayaran, uang muka, retur, dibayar berapa kali, sisa; opsi hanya yang belum lunas) dan **Urut Tanggal** (buku besar dengan saldo berjalan). Dengan tanggal awal, baris Saldo awal membawa sisa sebelum periode | Laporan > Utang |
| `modules/purchase/pages/BillLedgerPage.tsx` | Riwayat Utang per Faktur: satu faktur pembelian dengan setiap pembayaran/uang muka/retur beserta tanggal dan sisa; nomor faktur dan pemasok datang dari backend sehingga tetap tampil walau baris fakturnya di luar periode | Laporan > Utang |
| `modules/sales/components/DepositAllocationDialog.tsx` | Dialog memakai uang muka pelanggan untuk faktur: mode `invoice` (dari Faktur Penjualan, pilih uang muka yang masih tersisa) dan mode `deposit` (dari Uang Muka, pilih faktur yang belum lunas). Jumlah bawaan = sisa terkecil, lalu `POST /sales/customer-deposits/{id}/allocate-to-invoice/{invoiceId}`; butuh `sales.deposits.approve` | Form Faktur Penjualan (tombol "Pakai Uang Muka") dan form Uang Muka Pelanggan (tombol "Alokasikan ke Faktur") |
| `modules/purchase/components/VendorDepositAllocationDialog.tsx` | Dialog memakai uang muka pemasok untuk tagihan: mode `bill` (dari Faktur Pembelian, pilih uang muka yang masih tersisa) dan mode `deposit` (dari Uang Muka Pemasok, pilih tagihan yang belum lunas). Jumlah bawaan = sisa terkecil, lalu `POST /purchase/vendor-deposits/{id}/allocate-to-bill/{billId}`; butuh `purchase.deposits.approve` | Form Faktur Pembelian (tombol "Pakai Uang Muka") dan form Uang Muka Pemasok (tombol "Alokasikan ke Tagihan") |
| `components/shared/table/ListExportButton.tsx` | Tombol "Export" halaman daftar: mengambil SELURUH baris hasil filter aktif (paging 100/permintaan, batas 10.000) lalu menulisnya ke .xlsx | Semua halaman list yang punya ekspor |
| `modules/reports/components/ReportExportButton.tsx` | Tombol "Export Excel" modul Laporan: laporan sudah memegang seluruh barisnya di memori, jadi baris tinggal diratakan — tanpa paging ulang. Menggantikan `lib/exportCsv.ts` yang sudah dihapus | Semua halaman laporan, plus Anggaran & Project |
| `components/shared/form/AmountInput.tsx` | Input uang dengan pemisah ribuan id-ID; pengganti `<Input type="number">` untuk nominal | `LineItemsTable`, form transaksi |
| `components/shared/form/FormField.tsx` | Label + kontrol + slot error dengan kepadatan seragam | Semua form |
| `modules/master-data/components/AccountPickerDialog.tsx` | Dialog pemilih akun (filter No Akun/Nama Akun, checkbox, multi-pilih) | Form jurnal — memilih N akun mengisi N baris |
| `modules/master-data/components/ProductPickerDialog.tsx` | Dialog pemilih produk (pencarian, checkbox, multi-pilih lintas halaman, kolom harga) | Form Invoice Penjualan dan semua form Pembelian — memilih N produk mengisi N baris, harga jual/beli terisi otomatis |
| `modules/master-data/components/ProductLinePicker.tsx` | Sel produk di tabel baris (tombol pembuka dialog) | Form Pembelian: Permintaan, PO, Penerimaan Barang, Tagihan, Retur |
| `modules/master-data/components/useProductLinePicker.ts` | Hook: N produk terpilih mengisi N baris (baris pemicu dipertahankan, sisanya baris baru) | Form Pembelian, bersama `ProductPickCell` |
| `modules/master-data/components/AccountMappingGroupedFields.tsx` | Daftar field Account Mapping terkelompok per modul + `AccountPickerDialog` | Setup wizard (Step3AccountMapping) & Pengaturan → Pemetaan Akun (AccountMappingSettingsPage) — satu implementasi, kedua layar selalu identik |
| `modules/master-data/components/AccountMappingImportDialog.tsx` | Impor Mapping Key + Account Code dari CSV/XLSX, terapkan langsung lewat `updateMapping()` per baris (baris kosong dibiarkan) | Sama seperti `AccountMappingGroupedFields` — dipakai di Step3AccountMapping & AccountMappingSettingsPage |
| `modules/master-data/components/AccountMappingResetButton.tsx` | Tombol "Reset & Scan Ulang COA" + konfirmasi: `POST /master-data/account-mappings/reset-defaults` menimpa seluruh pemetaan dengan akun default (`default_account_codes`) yang ditemukan di COA saat ini; butuh `settings.company.edit` | Dipakai di Step3AccountMapping & AccountMappingSettingsPage |

Kolom `DataTable` kini punya `sortable` + `sortKey`; `sortKey` wajib memakai nama field
backend (allowlist `$listSortable` di service Laravel), bukan `id` kolom UI.
`ListSearchBar` punya prop `hint` untuk menyebutkan kolom apa saja yang dicari server.
