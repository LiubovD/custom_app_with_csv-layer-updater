# Rhode Island Sacred Sites Viewer

The Mashpee Wampanoag Tribe’s Rhode Island Sacred Sites Viewer is an interactive map of documented sacred places and archaeological sites in Rhode Island. Use it to explore sites by category, read about a place, and consult the sources listed in its record.

## Explore the map

1. Open the viewer and select **Sign in with ArcGIS**. Use an organizational account with access to the Rhode Island sites layer.
2. Zoom to an area of interest. To explore one type of site, open **Filters** and choose a **Category**. Select **Reset filters** to show all categories again.
3. Select a point to read the available site details. Check the **coordinate basis** and **location notes** when interpreting its position. Some points mark an approximate location or represent a larger documented area.

Open **Legend** to see what the map symbols mean, **Basemaps** to change the background, or **Print** to create a copy of the current map view.

If the viewer displays **Awaiting the Rhode Island layer**, the dataset has yet to be connected.

## Add sites from a CSV

Users with editing access can add new site records through **Import CSV**.

1. Prepare a CSV with the columns `id`, `name`, `latitude`, and `longitude` in any order. Give each site a unique ID and use WGS84 decimal degrees for its coordinates.
2. Choose your file and select **Validate and preview**. The preview identifies new sites, skips IDs already in the layer, and flags rows that need corrections.
3. Review the results, check the confirmation box, and select **Add new points** to save the valid new records.
