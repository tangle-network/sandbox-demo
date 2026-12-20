// Audit log only: prints each machine's id when it is created and deleted. The check does not depend on it.
import { subscribe } from "node:diagnostics_channel";
subscribe("sandbox-demo.box", (message) => console.error(`${new Date().toISOString()} ${message}`));
