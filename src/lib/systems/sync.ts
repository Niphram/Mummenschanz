import { boolean, ClassSerializer, string } from '../serde';

export class SyncData extends ClassSerializer {
	gdriveId = string(undefined, { optional: true });

	gdriveRevision = string(undefined, { optional: true });

	gdriveDirty = boolean(true);
}
