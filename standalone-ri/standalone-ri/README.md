# Rhode Island Sacred Sites

Place the standalone-ri folder beside standalone in the GitHub Pages repository. After publishing the Rhode Island hosted point layer, paste its HTTPS REST URL (including /FeatureServer/0 or the correct sublayer number) into layerUrl in settings.json. The same layer supplies the map, category choices, popups, duplicate checks and new point destination. The header and map tools follow the standalone viewer.

Register https://liubovd.github.io/custom_app_with_csv-layer-updater/standalone-ri/ as an allowed redirect URI for the ArcGIS OAuth application in settings.json. Share the layer with the intended users and enable adding features for editors. Open the viewer at that URL and sign in. An empty layer opens over Rhode Island.

For the existing workbook, export the RI sites worksheet as CSV UTF-8. Import CSV requires id, name, latitude and longitude and accepts optional site attributes. Coordinates must be WGS84 decimal degrees. Rows with missing or invalid coordinates are reported during preview. Category filtering is available when the service contains a category field. Review the preview and confirm before adding points.
