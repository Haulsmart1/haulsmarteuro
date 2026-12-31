import { isPersistentStore } from "../db.js";
import * as memory from "./memoryStore.js";
import * as persistent from "./pgStore.js";

function backend() {
  return isPersistentStore() ? persistent : memory;
}

export function resetBillingMemory() {
  memory.resetBillingMemory();
}

export function getMemorySnapshot() {
  return memory.getMemorySnapshot();
}

export async function getOrCreateAccount(userId, extras = {}) {
  return backend().getOrCreateAccount(userId, extras);
}

export async function getAccount(userId) {
  return backend().getAccount(userId);
}

export async function updateAccount(userId, patch) {
  return backend().updateAccount(userId, patch);
}

export async function listRegionSubscriptions(userId) {
  return backend().listRegionSubscriptions(userId);
}

export async function createPendingTransaction(row) {
  return backend().createPendingTransaction(row);
}

export async function findTransactionByReference(referenceId) {
  return backend().findTransactionByReference(referenceId);
}

export async function findTransactionByOrderId(orderId) {
  return backend().findTransactionByOrderId(orderId);
}

export async function findCompletedPayment(paymentId) {
  return backend().findCompletedPayment(paymentId);
}

export async function markEventProcessed(eventId) {
  return backend().markEventProcessed(eventId);
}

export async function hasProcessedEvent(eventId) {
  return backend().hasProcessedEvent(eventId);
}

export async function hasProcessedPayment(paymentId) {
  return backend().hasProcessedPayment(paymentId);
}

export async function applyCompletedPayment(input) {
  return backend().applyCompletedPayment(input);
}

export async function deductForwarderLoadCredit(userId) {
  return backend().deductForwarderLoadCredit(userId);
}

export async function seedAccount(userId, patch) {
  return backend().seedAccount(userId, patch);
}

export async function deleteBillingAccount(userId) {
  if (isPersistentStore()) return persistent.deleteAccountData(userId);
  return memory.updateAccount(userId, {
    onboarding_paid: false,
    load_credits: 0,
    subscribed_regions: [],
    carrier_paid_until: null,
  });
}
