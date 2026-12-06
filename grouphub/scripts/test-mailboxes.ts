/** The local test mailboxes (see mail-test-server.ts). Development only. */
export const testMailboxes = [
  { address: "info@xanthosenergy.test", company: "energy", displayName: "Xanthos Energy", shared: true, imapPort: 1143 },
  { address: "info@xanthosfarms.test", company: "farms", displayName: "Xanthos Farms", shared: true, imapPort: 1144 },
  // Mr Jesse's own mailbox: personal, only he can open it.
  { address: "jessie@xanthosfarms.test", company: "farms", displayName: "Dr. Allen-Ameri Jessie Domokuma", shared: false, imapPort: 1145, owner: "owner" },
  // The test staff member's own mailbox: the owner must NOT see it.
  { address: "ops@xanthosenergy.test", company: "energy", displayName: "Operations, Xanthos Energy", shared: false, imapPort: 1146, owner: "staff" },
] as const;
