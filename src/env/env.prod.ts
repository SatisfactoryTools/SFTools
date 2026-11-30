export const env = {
	production: true,
	webUrl: 'https://www.satisfactorytools.com',
	// Filled in by CI from the API_URL repository variable, so forks never default to the official API.
	apiUrl: '__API_URL__',
	desktopAppPublic: true,
	matomo: {
		url: 'https://analytics.greeny.dev/',
		siteId: 7,
		platformDimensionId: 1,
	},
};
