import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { LEVEL_NAME, LEVELS, LISTED_TRAILS, type Level } from '@/features/mountain';
import { useSeason } from '@/features/tracking/hooks';
import { feet, miles, plural } from '@/lib/format';
import { Fold } from '@/ui/fold';
import { Icon } from '@/ui/icon';
import { Bar, Board, LevelIcon, Page, Row, Txt } from '@/ui/kit';
import { space, useTheme } from '@/ui/theme';

export default function Trails() {
  const t = useTheme();
  const [open, setOpen] = useState<Level[]>([]);
  const { allTime } = useSeason();
  const got = new Set(allTime.collected);
  const times = new Map(allTime.favourites.map(f => [f.trail, f.times]));
  return (
    <Page>
      <Board style={{ gap: space.m }}>
        <Txt size="huge" tabular>{got.size}<Txt bold dim style={{ letterSpacing: 0 }}> of {LISTED_TRAILS.length} trails</Txt></Txt>
        <Bar value={got.size / LISTED_TRAILS.length} />
        <Txt size="small" dim>A trail counts once you’ve recorded at least a third of it.</Txt>
      </Board>
      <View style={{ gap: space.s }}>
        {LEVELS.map(level => {
          const list = LISTED_TRAILS.filter(x => x.level === level);
          return (
            <Fold
              key={level}
              left={<View style={{ width: 26, alignItems: 'center' }}><LevelIcon level={level} size={18} /></View>}
              title={LEVEL_NAME[level]}
              note={`${list.filter(x => got.has(x.id)).length} of ${list.length} skied`}
              open={open.includes(level)}
              onToggle={() => setOpen(o => (o.includes(level) ? o.filter(l => l !== level) : [...o, level]))}
            >
              {list.map(x => (
                <Row
                  key={x.id}
                  left={<View style={{ width: 26, alignItems: 'center' }}><LevelIcon level={level} filled={got.has(x.id)} /></View>}
                  title={x.name}
                  note={times.has(x.id) ? `Skied ${plural(times.get(x.id)!, 'time')}` : `${miles(x.lengthM)} mi, ${feet(x.dropM)} ft drop`}
                  right={got.has(x.id) ? <Icon name="check" size={15} color={t.open} /> : undefined}
                  onPress={() => router.push({ pathname: '/trail/[id]', params: { id: x.id } })}
                  label={`${x.name}, ${got.has(x.id) ? 'skied' : 'not skied yet'}`}
                />
              ))}
            </Fold>
          );
        })}
      </View>
    </Page>
  );
}
