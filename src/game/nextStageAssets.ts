import drawerOakInterior from '../assets/images/drawer_oak_interior_1796653462333.jpg';
import shelfWalnutCafe from '../assets/images/shelf_walnut_cafe_1796653453370.jpg';
import coffeeWorkshopTable from '../assets/images/coffee_workshop_table_1796653454676.jpg';
import coffeeGrinderBody from '../assets/images/coffee_grinder_body_1796733389186.jpg';
import bookParchmentSpread from '../assets/images/book_parchment_spread_1796653455173.jpg';

/**
 * Bundled painterly textures and surfaces for the tactile drawer, shelf,
 * tabletop coffee workshop, antique grinder body (without static crank), and open book spread
 * (kept separate from pure domain modules so Node unit tests never import binary image assets).
 */
export const NEXT_STAGE_ASSETS = {
  drawerOakInterior,
  shelfWalnutCafe,
  coffeeWorkshopTable,
  coffeeGrinderBody,
  bookParchmentSpread,
} as const;
