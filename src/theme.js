import { createContext, useContext } from 'react';
import { Easing } from 'react-native-reanimated';
import { palettes, DEFAULT_PALETTE } from './palettes';

export const ThemeCtx = createContext(palettes[DEFAULT_PALETTE]);
export const useC = () => useContext(ThemeCtx);
export const FONTS = {
  Marcellus: require('../assets/fonts/Marcellus.ttf'),
  Ins: require('../assets/fonts/InstrumentSans.ttf'),
  InsM: require('../assets/fonts/InstrumentSansMedium.ttf'),
  InsB: require('../assets/fonts/InstrumentSansSemiBold.ttf'),
};
export const OUT = Easing.bezier(0.22, 1, 0.36, 1); // berhenti lembut
export const IO = Easing.bezier(0.65, 0, 0.2, 1); // pelan, cepat, pelan
export { palettes, DEFAULT_PALETTE };
