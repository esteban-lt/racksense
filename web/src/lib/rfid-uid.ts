// Same format as the firmware: uppercase hex without separators (4, 7 or 10 byte UIDs)
export const RFID_UID_PATTERN = /^([0-9A-F]{8}|[0-9A-F]{14}|[0-9A-F]{20})$/;

export const normalizeRfidUid = (value: string) => value.toUpperCase().replace(/[^0-9A-F]/g, '');
