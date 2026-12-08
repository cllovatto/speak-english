/**
 * The 40 missions: content, not data. They ship in the bundle and the database stores
 * only what the student and the teacher did with each one, keyed by its index, so a
 * mission's text can be corrected without a migration.
 *
 * Their order is the unlock order (see progress.ts), so a mission must never be inserted
 * or removed in the middle once anything has been recorded against the ones after it.
 */

export interface Mission {
  readonly title: string;
  readonly questions: readonly string[];
  /** A model paragraph, given for the first few missions only. */
  readonly model?: string;
}

/** Missions per week: one a day, Monday to Friday. */
export const PER_WEEK = 5;

export const MISSIONS: readonly Mission[] = [
  {
    title: 'My favorite video game',
    questions: [
      'What is your favorite video game?',
      'What can you do in this game?',
      'Who do you usually play with?',
      'Why do you like this game?',
    ],
    model:
      'My favorite video game is Minecraft. In this game, I can build houses, explore different places, find diamonds, and fight monsters. I usually play with my friends, but sometimes I play alone. I love Minecraft because I can be creative and do something different every day.',
  },
  {
    title: 'My perfect Minecraft house',
    questions: [
      'Where is your perfect Minecraft house?',
      'How big is it?',
      'What rooms are there?',
      'What special things are there in your house?',
    ],
    model:
      'My perfect Minecraft house is on a mountain. It is very big and has three floors. There are four bedrooms, a kitchen, a gaming room, and a secret room under the house. There is also a big garden with animals. I have a swimming pool and a special room for my diamonds.',
  },
  {
    title: 'The coolest dinosaur',
    questions: [
      'What is your favorite dinosaur?',
      'What did it look like?',
      'What did it eat?',
      'Why do you think it was cool?',
    ],
    model:
      'My favorite dinosaur is the T. rex. It was very big and had a huge head, small arms, and sharp teeth. It lived millions of years ago and ate meat. I think this dinosaur was really cool because it was strong and powerful. I would love to see a real T. rex, but from a safe place!',
  },
  {
    title: 'My dream gaming setup',
    questions: [
      'Where is your gaming room?',
      'What technology do you have in it?',
      'What colors are there?',
      'What makes it special?',
    ],
  },
  {
    title: 'A day in the life of my dog',
    questions: [
      'What does your dog do in the morning?',
      'What does your dog like to eat?',
      'What does your dog do in the afternoon?',
      'Where does your dog sleep?',
    ],
  },
  {
    title: 'Why dachshunds are awesome',
    questions: [
      'What do dachshunds look like?',
      'What are they good at?',
      'What do they like to do?',
      'Why do you like them?',
    ],
  },
  {
    title: 'An animal with a superpower',
    questions: [
      'What animal is it?',
      'Where does it live?',
      'What amazing things can it do?',
      'Do you want the same superpower?',
    ],
  },
  {
    title: 'My favorite game character',
    questions: [
      'What is your favorite character’s name?',
      'What does this character look like?',
      'What can this character do?',
      'Why do you like this character?',
    ],
  },
  {
    title: 'My weekend routine',
    questions: [
      'What time do you usually get up?',
      'What do you do in the morning?',
      'What do you do for fun?',
      'What is your favorite part of the weekend?',
    ],
  },
  {
    title: 'Three things I can’t live without',
    questions: [
      'What are these three things?',
      'How often do you use them?',
      'Why are they important?',
      'Which one is your favorite?',
    ],
  },
  {
    title: 'A robot in my house',
    questions: [
      'What does your robot look like?',
      'What is its name?',
      'What can it do for you?',
      'Can it play video games with you?',
    ],
  },
  {
    title: 'My favorite YouTuber',
    questions: [
      'Who is your favorite YouTuber?',
      'What videos does this person make?',
      'How often do you watch them?',
      'Why do you like this YouTuber?',
    ],
  },
  {
    title: 'A strange animal',
    questions: ['What is its name?', 'What does it look like?', 'Where does it live?', 'What is unusual about it?'],
  },
  {
    title: 'My perfect Saturday',
    questions: [
      'What time do you want to get up?',
      'What do you want to eat?',
      'What do you want to do?',
      'Who do you want to spend the day with?',
    ],
  },
  {
    title: 'A world with dinosaurs',
    questions: [
      'Imagine dinosaurs are alive today. Where do they live?',
      'Which dinosaurs are dangerous?',
      'Can people have dinosaurs as pets?',
      'What dinosaur do you want to see?',
    ],
  },
  {
    title: 'My favorite place in Minecraft',
    questions: [
      'What is your favorite place?',
      'What does it look like?',
      'What can you find there?',
      'Why do you like it?',
    ],
  },
  {
    title: 'An interesting fact about space',
    questions: [
      'What planet or space object do you want to talk about?',
      'What does it look like?',
      'What interesting facts do you know about it?',
      'Why is it interesting?',
    ],
  },
  {
    title: 'My own video game',
    questions: [
      'What is the name of your game?',
      'Where does it take place?',
      'What can players do?',
      'How can players win?',
    ],
  },
  {
    title: 'Things I’m good at',
    questions: [
      'What three things can you do well?',
      'How often do you do them?',
      'Which activity is your favorite?',
      'What new skill do you want to learn?',
    ],
  },
  {
    title: 'My dream pet',
    questions: [
      'What animal do you want?',
      'What name do you want to give it?',
      'Where can it sleep?',
      'What can you do together?',
    ],
  },
  {
    title: 'The most dangerous animal',
    questions: [
      'What animal do you think is dangerous?',
      'Where does it live?',
      'What does it eat?',
      'Why is it dangerous?',
    ],
  },
  {
    title: 'My favorite piece of technology',
    questions: [
      'What is your favorite electronic device?',
      'What does it look like?',
      'What can you do with it?',
      'How often do you use it?',
    ],
  },
  {
    title: 'A secret room in my house',
    questions: [
      'Where is your secret room?',
      'How can you get inside?',
      'What things are there?',
      'Who can visit your room?',
    ],
  },
  {
    title: 'Life without the internet',
    questions: [
      'What can you do without the internet?',
      'What things can’t you do?',
      'Can you have fun without it?',
      'Is life without it better or worse?',
    ],
  },
  {
    title: 'A funny thing my pet does',
    questions: [
      'What funny thing does your pet do?',
      'When does it do this?',
      'How do people react?',
      'What other funny things does it do?',
    ],
  },
  {
    title: 'My last gaming adventure',
    questions: ['What game did you play?', 'Who did you play with?', 'What did you do?', 'Did you have fun?'],
  },
  {
    title: 'An invention for dogs',
    questions: [
      'What do you want to invent?',
      'What does it look like?',
      'How does it work?',
      'Why is it good for dogs?',
    ],
  },
  {
    title: 'My favorite prehistoric animal',
    questions: ['What is its name?', 'What did it look like?', 'Where did it live?', 'What was special about it?'],
  },
  {
    title: 'Three interesting facts about an animal',
    questions: [
      'What animal do you want to talk about?',
      'Where does it live?',
      'What special things can it do?',
      'What is the most surprising fact about it?',
    ],
  },
  {
    title: 'A school of the future',
    questions: [
      'What does your school look like?',
      'What technology is there in the classrooms?',
      'What do students learn?',
      'Are there robots at this school?',
    ],
  },
  {
    title: 'My survival kit',
    questions: [
      'Imagine you are on a desert island. What five things do you need?',
      'How can you find food?',
      'Where can you sleep?',
      'What animal do you want with you?',
    ],
  },
  {
    title: 'An amazing place on Earth',
    questions: [
      'What place do you want to talk about?',
      'Where is it?',
      'What can you see or do there?',
      'Why do you want to visit it?',
    ],
  },
  {
    title: 'My own superhero',
    questions: [
      'What is your superhero’s name?',
      'What does your superhero look like?',
      'What superpowers does your superhero have?',
      'How does your superhero help people?',
    ],
  },
  {
    title: 'My ideal vacation',
    questions: [
      'Where do you want to go?',
      'Who do you want to go with?',
      'What activities do you want to do?',
      'What food do you want to try?',
    ],
  },
  {
    title: 'A game I recommend',
    questions: [
      'What is the name of the game?',
      'What is it about?',
      'Is it easy or difficult?',
      'Why do you recommend it?',
    ],
  },
  {
    title: 'A conversation with an alien',
    questions: [
      'What does the alien look like?',
      'What questions do you want to ask it?',
      'What do you want to tell it about Earth?',
      'What game do you want to play with it?',
    ],
  },
  {
    title: 'My life in 2040',
    questions: [
      'How old will you be in 2040?',
      'Where do you want to live?',
      'What job do you want to have?',
      'What technology do you want in your house?',
    ],
  },
  {
    title: 'Something cool I learned recently',
    questions: [
      'What did you learn?',
      'Where did you learn it?',
      'Was it easy to understand?',
      'Why is it interesting?',
    ],
  },
  {
    title: 'Humans vs. animals',
    questions: [
      'What can humans do that animals can’t?',
      'What can animals do that humans can’t?',
      'What animal has an amazing ability?',
      'What animal ability do you want to have?',
    ],
  },
  {
    title: 'My top three video games',
    questions: [
      'What are your three favorite games?',
      'What is special about each game?',
      'Which game is the most difficult?',
      'Which game is the most fun?',
    ],
  },
];

export const MISSION_COUNT = MISSIONS.length;
export const WEEK_COUNT = Math.ceil(MISSION_COUNT / PER_WEEK);

/** The week (0-based) a mission (0-based) belongs to. */
export const weekOf = (mission: number): number => Math.floor(mission / PER_WEEK);

/** A mission number as it reads on screen: 1-based, two digits. */
export const missionLabel = (mission: number): string => String(mission + 1).padStart(2, '0');

/** True for an integer that indexes a mission; the server checks every route parameter with it. */
export const isMissionIndex = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MISSION_COUNT;
