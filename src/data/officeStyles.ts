export const accents = { Original: '', Lagoon: '#217e85', Clay: '#b55538', Orchid: '#7553a7', Pine: '#39774d' };
export const floors = { Original: '', Oak: '#c6935e', Slate: '#576576', Limestone: '#e2d9c7', Carpet: '#63767b' };
export const materials = { Matte:"#99aa94", Oak:"#dcae76", Walnut:"#946346", Linen:"#e4dac8", Steel:"#97adb8", Terrazzo:"#dfcaba" };
export type Finish = { material:keyof typeof materials; color:string; tinted?:boolean };
export type Surfaces = Partial<Record<"floor"|"walls"|"trim",Finish>>;
export interface OfficeDesign {
  surfaces?: Surfaces;
  accent: keyof typeof accents;
  floor: keyof typeof floors;
  greenery: boolean;
  night: boolean;
}
export const defaultDesign: OfficeDesign = { accent: 'Original', floor: 'Original', greenery: false, night: false };

export const officeStyles = {
  hacker_den: {
    era: 'The garage days', detail: 'A garage, a hand-me-down sofa and a dream.',
    floor: '#928d7e', side: '#d0ba91', back: '#d3bc94', trim: '#855231', ground: '#617f65',
  },
  house: {
    era: 'The whole house', detail: 'Turn the living room into a studio. The original garage becomes a workshop with storage and space for a server or meeting booth.',
    floor: '#d39a62', side: '#987255', back: '#f4c688', trim: '#477568', ground: '#779659',
  },
  small: {
    era: 'The first lease', detail: 'A private coworking suite in the old print shop. Two desk zones, shared reception and a café under striped awnings.',
    floor: '#d9a76b', side: '#ac5139', back: '#bf674a', trim: '#573d32', ground: '#829b85',
  },
  half: {
    era: 'Half a floor', detail: 'You have the west wing of floor five. You have a private meeting suite and share the lift lobby with the company next door.',
    floor: '#c7c3ac', side: '#325469', back: '#507884', trim: '#175953', ground: '#728897',
  },
  medium: {
    era: 'Above the treetops', detail: 'All of floor five is yours. Open up the east wing for research, a second lounge and a garden around the koi pond.',
    floor: '#d5cdb0', side: '#26645f', back: '#89c5ac', trim: '#226459', ground: '#668e74',
  },
  large: {
    era: 'Above the city', detail: 'Three connected floors with six studios and a pair of glass lifts.',
    floor: '#696c80', side: '#1c2a47', back: '#384264', trim: '#efb75c', ground: '#535e82',
  },
  building: {
    era: 'The whole building', detail: 'Twelve floors, a private lift bank and a boardroom at the top of the tower.',
    floor: '#ded2b5', side: '#154e52', back: '#38716e', trim: '#166d63', ground: '#526879',
  },
  campus: {
    era: 'Your own neighborhood', detail: 'Three four-story buildings share a tree-lined promenade. Your teams move together, four floors at a time.',
    floor: '#dfd8c4', side: '#1a6d74', back: '#d2eae7', trim: '#228b88', ground: '#78a365',
  },
};
