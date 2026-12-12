// Alle minispillene. Nye spill legges til her (se README for oppskrift).
import stoppeklokke from './stoppeklokke.js';
import polse from './polse.js';
import farger from './farger.js';
import grontlys from './grontlys.js';
import brunost from './brunost.js';
import elger from './elger.js';
import troll from './troll.js';
import simon from './simon.js';
import finn from './finn.js';
import sti from './sti.js';
import banditt from './banditt.js';
import balanse from './balanse.js';
import skjenk from './skjenk.js';
import ikketrykk from './ikketrykk.js';
import piler from './piler.js';
import kalender from './kalender.js';
import nissen from './nissen.js';
import pepperkaker from './pepperkaker.js';
import takt from './takt.js';
import memory from './memory.js';

export const GAME_LIST = [
  stoppeklokke, polse, farger, grontlys, brunost, elger, troll, simon,
  finn, sti, banditt, balanse, skjenk, ikketrykk, piler, kalender,
  nissen, pepperkaker, takt, memory,
];

export const GAMES = Object.fromEntries(GAME_LIST.map((g) => [g.id, g]));
