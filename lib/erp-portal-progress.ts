import type {
  FactoryPoStatus,
  FulfillmentDocType,
  LogisticsShipmentStatus,
} from "../db/erp-core-schema.ts";

export const CUSTOMER_PROGRESS_STAGES = [
  { key: "order_confirmed", label: "Order Confirmed", zh: "订单已确认" },
  { key: "in_factory_production", label: "In Factory Production", zh: "工厂生产中" },
  { key: "in_cross_border_transit", label: "In Cross-Border Transit", zh: "跨境运输中" },
  { key: "warehouse_qc_passed", label: "Warehouse QC Passed", zh: "仓库查验通过" },
  { key: "ready_for_pickup_or_install", label: "Ready for Pick-up / Installation", zh: "待自提 / 待安装" },
] as const;

export type CustomerProgressStageKey = (typeof CUSTOMER_PROGRESS_STAGES)[number]["key"];

export interface ProgressSourceState {
  overallStatus?: string;
  poStatuses: readonly (FactoryPoStatus | string)[];
  shipmentStatuses: readonly (LogisticsShipmentStatus | string)[];
  completedDocTypes: readonly (FulfillmentDocType | string)[];
}

export interface ComputedCustomerProgress {
  stepIndex: number; // 0..4
  stageKey: CustomerProgressStageKey;
  stageLabel: string;
  stageZh: string;
  stages: Array<{
    key: CustomerProgressStageKey;
    label: string;
    zh: string;
    completed: boolean;
    active: boolean;
  }>;
}

/**
 * Automatically maps internal Factory PO, Logistics Shipment, and Warehouse Fulfillment states
 * into the sanitized 5-step customer progress timeline.
 */
export function computeCustomerProgress(state: ProgressSourceState): ComputedCustomerProgress {
  const poSet = new Set(state.poStatuses);
  const shipSet = new Set(state.shipmentStatuses);
  const docSet = new Set(state.completedDocTypes);
  const status = String(state.overallStatus || "").toLowerCase();

  let stepIndex = 0; // Order Confirmed

  // Step 1: In Factory Production
  if (
    status === "in_production" ||
    poSet.has("Accepted") ||
    poSet.has("Cutting") ||
    poSet.has("Assembling") ||
    poSet.has("QC_Passed") ||
    poSet.has("Shipped_To_Forwarder")
  ) {
    stepIndex = 1;
  }

  // Step 2: In Cross-Border Transit
  if (
    status === "in_transit" ||
    poSet.has("Shipped_To_Forwarder") ||
    shipSet.has("Picked_Up") ||
    shipSet.has("In_Transit") ||
    shipSet.has("Customs")
  ) {
    stepIndex = 2;
  }

  // Step 3: Warehouse QC Passed
  if (
    status === "warehouse_qc_passed" ||
    shipSet.has("Delivered_To_Warehouse") ||
    docSet.has("qc")
  ) {
    stepIndex = 3;
  }

  // Step 4: Ready for Pick-up / Installation
  if (
    status === "ready_for_pickup_or_install" ||
    status === "completed" ||
    docSet.has("pickup") ||
    docSet.has("install") ||
    (shipSet.has("Delivered_To_Warehouse") && docSet.has("qc"))
  ) {
    stepIndex = 4;
  }

  const current = CUSTOMER_PROGRESS_STAGES[stepIndex];
  return {
    stepIndex,
    stageKey: current.key,
    stageLabel: current.label,
    stageZh: current.zh,
    stages: CUSTOMER_PROGRESS_STAGES.map((stage, idx) => ({
      key: stage.key,
      label: stage.label,
      zh: stage.zh,
      completed: idx < stepIndex,
      active: idx === stepIndex,
    })),
  };
}

/**
 * Computes the Master Order overall_status whenever Factory POs or Logistics Shipments change.
 */
export function deriveMasterOrderStatus(state: ProgressSourceState): string {
  const progress = computeCustomerProgress(state);
  switch (progress.stepIndex) {
    case 4:
      return "ready_for_pickup_or_install";
    case 3:
      return "warehouse_qc_passed";
    case 2:
      return "in_transit";
    case 1:
      return "in_production";
    default:
      return "confirmed";
  }
}
