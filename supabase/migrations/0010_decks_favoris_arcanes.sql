-- Specs de Sarah du 19 novembre : decks en favori (bibliothèque, onglet FAVORIS)
-- et description de chaque arcane sur la page d'une carte. Descriptions
-- rédigées par défaut, modifiables dans /admin/arcanes.

create table public.deck_favorites (
  user_id     uuid not null references auth.users(id) on delete cascade,
  deck_id     uuid not null references public.decks(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, deck_id)
);
alter table public.deck_favorites enable row level security;
create policy "ses favoris" on public.deck_favorites for select using (auth.uid() = user_id);
grant select on public.deck_favorites to authenticated;

alter table public.arcana
  add column description_fr text not null default '',
  add column description_en text not null default '';

update public.arcana a set description_fr = d.fr, description_en = d.en
from (values
  (0, 'Le Mat avance sans carte ni bagage, porté par l''élan plus que par le plan. Il parle de liberté, de départ et de cette part de soi qui ose avant de savoir. Dans un tirage, il invite à faire confiance au mouvement, en gardant un œil sur le bord de la route.',
      'The Fool walks on without map or luggage, carried by momentum rather than a plan. He speaks of freedom, beginnings and the part of you that dares before it knows. In a reading, he invites you to trust the movement, while keeping an eye on the edge of the road.'),
  (1, 'Le Bateleur pose sur sa table tout ce dont il dispose. Il parle de commencement, d''habileté et de la capacité à faire avec ce qui est là. Dans un tirage, il rappelle que les outils sont déjà entre tes mains : reste à choisir lequel prendre en premier.',
      'The Juggler lays out everything he has on his table. He speaks of beginnings, skill and the ability to work with what is already here. In a reading, he reminds you that the tools are already in your hands: what remains is choosing which one to pick up first.'),
  (2, 'La Papesse lit en silence, gardienne de ce qui ne se dit pas encore. Elle parle d''intuition, de patience et de savoir intérieur. Dans un tirage, elle invite à écouter avant d''agir, et à laisser mûrir ce qui demande du temps.',
      'The Popess reads in silence, keeper of what is not yet said. She speaks of intuition, patience and inner knowing. In a reading, she invites you to listen before acting, and to let ripen what needs time.'),
  (3, 'L''Impératrice tient son sceptre avec aisance : elle crée, elle parle, elle rayonne. Elle évoque la fécondité des idées, l''expression et la confiance en sa propre voix. Dans un tirage, elle encourage à donner forme à ce qui veut naître.',
      'The Empress holds her sceptre with ease: she creates, speaks and shines. She evokes fertile ideas, expression and trust in your own voice. In a reading, she encourages you to give shape to what wants to be born.'),
  (4, 'L''Empereur est assis, solide, les pieds bien posés. Il parle de structure, de responsabilité et de la force tranquille de ce qui tient. Dans un tirage, il invite à poser un cadre, à décider, et à habiter pleinement sa place.',
      'The Emperor sits firm, feet well planted. He speaks of structure, responsibility and the quiet strength of what holds. In a reading, he invites you to set a frame, to decide, and to fully inhabit your place.'),
  (5, 'Le Pape transmet, relie, écoute ceux qui viennent à lui. Il évoque la parole juste, les valeurs et ce que l''on apprend des autres. Dans un tirage, il interroge ce en quoi tu crois, et ce que tu choisis de transmettre.',
      'The Pope passes on, connects, listens to those who come to him. He evokes the right words, values and what we learn from others. In a reading, he questions what you believe in, and what you choose to pass on.'),
  (6, 'L''Amoureux se tient entre deux élans, au moment du choix. Il parle de lien, de désir et de ce qui engage le cœur. Dans un tirage, il invite à choisir ce qui te ressemble vraiment, plutôt que ce que l''on attend de toi.',
      'The Lover stands between two pulls, at the moment of choice. He speaks of connection, desire and what engages the heart. In a reading, he invites you to choose what truly resembles you, rather than what others expect.'),
  (7, 'Le Chariot avance, maître de ses deux chevaux qui tirent chacun de leur côté. Il parle d''élan, de victoire et de direction. Dans un tirage, il encourage à tenir le cap en accordant les forces qui t''animent.',
      'The Chariot moves forward, master of two horses pulling each their own way. It speaks of drive, victory and direction. In a reading, it encourages you to hold your course by bringing your inner forces into line.'),
  (8, 'La Justice tient la balance et l''épée : elle pèse, puis elle tranche. Elle parle d''équilibre, de clarté et de responsabilité. Dans un tirage, elle invite à regarder les faits avec honnêteté et à décider en conséquence.',
      'Justice holds the scales and the sword: she weighs, then she decides. She speaks of balance, clarity and responsibility. In a reading, she invites you to look at the facts honestly and to decide accordingly.'),
  (9, 'L''Hermite éclaire juste assez pour le pas suivant. Il parle de retrait, de recherche intérieure et de sagesse lente. Dans un tirage, il invite à prendre du recul et à trouver ta propre lumière plutôt que celle des autres.',
      'The Hermit gives just enough light for the next step. He speaks of withdrawal, inner search and slow wisdom. In a reading, he invites you to step back and find your own light rather than someone else''s.'),
  (10, 'La Roue de Fortune tourne : ce qui monte redescend, ce qui stagne repart. Elle parle de cycles, de changement et de ce qui ne dépend pas que de nous. Dans un tirage, elle invite à saisir le mouvement plutôt qu''à lui résister.',
      'The Wheel of Fortune turns: what rises comes down, what stalls moves again. It speaks of cycles, change and what does not depend on us alone. In a reading, it invites you to ride the movement rather than resist it.'),
  (11, 'La Force ouvre la gueule du lion sans effort apparent. Elle parle de courage doux, de maîtrise et de confiance en sa puissance. Dans un tirage, elle rappelle que la vraie force apprivoise plus qu''elle ne combat.',
      'Fortitude opens the lion''s jaws with no visible effort. She speaks of gentle courage, mastery and trust in your own power. In a reading, she reminds you that real strength tames more than it fights.'),
  (12, 'Le Pendu voit le monde à l''envers, immobile par choix. Il parle de pause, de lâcher-prise et de nouveau regard. Dans un tirage, il invite à cesser de forcer pour laisser apparaître une autre manière de voir.',
      'The Hanged Man sees the world upside down, still by choice. He speaks of pause, letting go and a fresh perspective. In a reading, he invites you to stop forcing so that another way of seeing can appear.'),
  (13, 'L''Arcane sans nom fauche ce qui a fait son temps pour laisser place au neuf. Il parle de fin, de transformation et de renouveau. Dans un tirage, il invite à laisser partir ce qui ne te porte plus.',
      'The Nameless Arcanum mows down what has had its time to make room for the new. It speaks of endings, transformation and renewal. In a reading, it invites you to let go of what no longer carries you.'),
  (14, 'La Tempérance verse d''un vase à l''autre, sans perdre une goutte. Elle parle d''équilibre, de patience et de juste mesure. Dans un tirage, elle invite à doser, à accorder des parts de toi qui semblent s''opposer.',
      'Temperance pours from one vessel to the other without losing a drop. She speaks of balance, patience and the right measure. In a reading, she invites you to blend parts of yourself that seem at odds.'),
  (15, 'Le Diable tient ses figures par des liens qu''elles pourraient défaire. Il parle de désir, d''attachement et d''énergie brute. Dans un tirage, il invite à regarder ce qui te tient, et ce que tu en retires vraiment.',
      'The Devil holds his figures by ties they could undo. He speaks of desire, attachment and raw energy. In a reading, he invites you to look at what has a hold on you, and what you truly get from it.'),
  (16, 'La Maison Dieu s''ouvre d''un coup : ce qui était enfermé prend l''air. Elle parle de bouleversement, de libération et de vérité soudaine. Dans un tirage, elle rappelle qu''un effondrement peut aussi être une ouverture.',
      'The House of God bursts open: what was shut in gets air. It speaks of upheaval, release and sudden truth. In a reading, it reminds you that a collapse can also be an opening.'),
  (17, 'L''Étoile verse son eau sur la terre, nue et confiante. Elle parle d''espoir, de générosité et de ressourcement. Dans un tirage, elle invite à te laisser porter par ce qui t''inspire et à reprendre confiance.',
      'The Star pours her water onto the earth, bare and trusting. She speaks of hope, generosity and renewal. In a reading, she invites you to be carried by what inspires you and to regain confidence.'),
  (18, 'La Lune éclaire à moitié : les formes se devinent, les peurs grandissent. Elle parle d''imaginaire, d''émotions et de ce qui reste flou. Dans un tirage, elle invite à accueillir le trouble sans le prendre pour une certitude.',
      'The Moon gives half a light: shapes are guessed at, fears grow. She speaks of imagination, emotions and what remains unclear. In a reading, she invites you to welcome the blur without mistaking it for certainty.'),
  (19, 'Le Soleil réchauffe deux figures côte à côte, simplement présentes. Il parle de joie, de clarté et de lien sincère. Dans un tirage, il invite à te montrer tel que tu es et à savourer ce qui va bien.',
      'The Sun warms two figures side by side, simply present. It speaks of joy, clarity and sincere connection. In a reading, it invites you to show yourself as you are and to savour what is going well.'),
  (20, 'Le Jugement sonne l''appel : quelque chose se réveille et se relève. Il parle de renaissance, de vocation et d''évidence. Dans un tirage, il invite à répondre à ce qui t''appelle depuis longtemps.',
      'Judgement sounds the call: something wakes and rises. It speaks of rebirth, calling and sudden certainty. In a reading, it invites you to answer what has been calling you for a long time.'),
  (21, 'Le Monde clôt le voyage des arcanes majeurs : un cycle s''achève et chaque élément trouve sa place. Il parle d''accomplissement, d''unité retrouvée et de la joie tranquille d''être là où l''on doit être. Dans un tirage, il invite à reconnaître ce qui a été accompli avant de repartir.',
      'The World closes the journey of the major arcana: a cycle ends and each element finds its place. It speaks of fulfilment, regained unity and the quiet joy of being where you belong. In a reading, it invites you to recognise what has been achieved before setting out again.')
) as d(n, fr, en)
where a.number = d.n;
