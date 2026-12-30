import { SymbolView, type SymbolViewProps } from 'expo-symbols';

const NAMES = {
  mountain: ['mountain.2.fill', 'landscape'],
  map: ['map.fill', 'map'],
  ski: ['figure.skiing.downhill', 'downhill_skiing'],
  friends: ['person.2.fill', 'group'],
  ticket: ['ticket.fill', 'confirmation_number'],
  lift: ['cablecar.fill', 'gondola_lift'],
  hike: ['figure.hiking', 'hiking'],
  snow: ['snowflake', 'ac_unit'],
  wind: ['wind', 'air'],
  night: ['moon.fill', 'dark_mode'],
  park: ['flag.fill', 'flag'],
  groomed: ['line.3.horizontal', 'density_medium'],
  next: ['chevron.right', 'chevron_right'],
  down: ['chevron.down', 'keyboard_arrow_down'],
  up: ['chevron.up', 'keyboard_arrow_up'],
  locate: ['location.fill', 'my_location'],
  fit: ['arrow.up.left.and.arrow.down.right', 'zoom_out_map'],
  radar: ['dot.radiowaves.left.and.right', 'radar'],
  share: ['square.and.arrow.up', 'share'],
  trash: ['trash', 'delete'],
  close: ['xmark', 'close'],
  check: ['checkmark', 'check'],
  play: ['play.fill', 'play_arrow'],
  pause: ['pause.fill', 'pause'],
  stop: ['stop.fill', 'stop'],
  trophy: ['trophy.fill', 'emoji_events'],
  phone: ['phone.fill', 'call'],
  pin: ['mappin', 'location_on'],
  web: ['safari.fill', 'public'],
  settings: ['gearshape.fill', 'settings'],
  add: ['person.badge.plus', 'person_add'],
  lock: ['lock.fill', 'lock'],
  lodge: ['house.fill', 'home'],
  hotel: ['bed.double.fill', 'hotel'],
  tubing: ['circle.circle.fill', 'album'],
  bell: ['bell.fill', 'notifications'],
  layers: ['square.3.layers.3d', 'layers'],
  speed: ['gauge.with.needle.fill', 'speed'],
  dining: ['fork.knife', 'restaurant'],
  coffee: ['cup.and.saucer.fill', 'local_cafe'],
  drinks: ['wineglass.fill', 'local_bar'],
  truck: ['truck.box.fill', 'local_shipping'],
  snack: ['takeoutbag.and.cup.and.straw.fill', 'takeout_dining'],
  hours: ['clock.fill', 'schedule'],
  gear: ['figure.skiing.crosscountry', 'nordic_walking'],
  star: ['star.fill', 'star'],
  search: ['magnifyingglass', 'search'],
  person: ['person.crop.circle.fill', 'account_circle'],
  menu: ['book.fill', 'menu_book'],
  backup: ['icloud.fill', 'cloud'],
  test: ['hammer.fill', 'construction'],
} as const;

export type IconName = keyof typeof NAMES;

export function Icon({ name, size = 18, color }: { name: IconName; size?: number; color: string }) {
  const [ios, android] = NAMES[name];
  return <Glyph ios={ios} android={android} size={size} color={color} />;
}

/** For icons chosen by data, such as the weather. */
export function Glyph({ ios, android, size, color }: { ios: string; android: string; size: number; color: string }) {
  return (
    <SymbolView
      name={{ ios, android } as SymbolViewProps['name']}
      size={size}
      tintColor={color}
      style={{ width: size, height: size }}
    />
  );
}
