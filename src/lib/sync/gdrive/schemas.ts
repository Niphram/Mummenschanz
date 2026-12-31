import * as v from 'valibot';

export const AuthorizationCodeResponse = v.object({
	access_token: v.pipe(v.string(), v.nonEmpty()),
	expires_in: v.pipe(v.number(), v.minValue(0)),

	id_token: v.optional(v.string()),

	scope: v.pipe(
		v.string(),
		v.transform((input) => input.split(' ')),
		v.includes('https://www.googleapis.com/auth/drive.appdata'),
	),

	token_type: v.literal('Bearer'),

	refresh_token: v.optional(v.pipe(v.string(), v.nonEmpty())),
	refresh_token_expires_in: v.optional(v.pipe(v.number(), v.minValue(0))),
});

export const TokenEndpointErrorResponse = v.object({
	error: v.picklist([
		'invalid_request',
		'invalid_client',
		'invalid_grant',
		'unauthorized_client',
		'unsupported_grant_type',
		'invalid_scope',
	]),
	error_description: v.pipe(v.string(), v.nonEmpty()),
});

export const FileSchema = v.looseObject({
	kind: v.literal('drive#file'),

	id: v.pipe(v.string(), v.nonEmpty()),
	name: v.pipe(v.string(), v.nonEmpty()),
	mimeType: v.pipe(v.string(), v.nonEmpty()),
	headRevisionId: v.pipe(v.string(), v.nonEmpty()),
	modifiedTime: v.pipe(v.string(), v.isoTimestamp(), v.toDate()),
	trashed: v.pipe(v.boolean()),
});

export type FileType = v.InferOutput<typeof FileSchema>;

export const FileListSchema = v.looseObject({
	kind: v.literal('drive#fileList'),

	files: v.array(FileSchema),
	incompleteSearch: v.boolean(),
});

export type FileListType = v.InferOutput<typeof FileListSchema>;
