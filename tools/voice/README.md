# Voices

| What | Recorded by | Packed by | In the game |
| --- | --- | --- | --- |
| Soldiers, English | `shout.py`, and clips of the Army Voice Pack | `pack.py en` | `assets/voice/en.bin` |
| Soldiers, Vietnamese | `shout_vi.py` | `pack.py vi` | `assets/voice/vi.bin` |
| Narrator, sergeant Weber | `narrate.py` | `narrate_pack.py`, `narrate_add.py` | `assets/voice/story-*.bin` |
| The commander's file | `finds.py` | `finds_pack.py` | `assets/voice/finds/` |
| Rain: far off, on the sea, on sand, on earth | | `rain.py` | `assets/sound/rain-*.mp3` |
| The alarm on the command post | | `alarm.py` | `assets/sound/alarm.mp3` |
| Music under the map of Europe | | `map_music.sh` | `assets/sound/map.mp3` |
| Music under the last film | | `win_music.sh` | `assets/sound/win.mp3` |

## A new wording for Weber

He calls the player "thiếu úy" / "lieutenant", never commander. Change the line in `js/i18n.js` (`STORY.tut`, `STORY.ask`), then record only that line, pick a take and put it in; the other lines stay as they are. Here lines 0 and 15, in Vietnamese. In English the voice is `bm_daniel`. Work in a scratch folder.

```
python narrate.py vi "Thiện Minh" 5 tut:0,15      # nar/vi/Thiện_Minh/tut-<line>-<take>.wav
mkdir pick && cp nar/vi/Thiện_Minh/tut-0-0.wav pick/tut-0.wav && cp nar/vi/Thiện_Minh/tut-15-4.wav pick/tut-15.wav
python -I narrate_pack.py pick pick.bin && python -I narrate_add.py <game>/assets/voice/story-vi.bin pick.bin
```

Let faster-whisper `large-v3-turbo` listen to the takes: `small` takes "thiếu úy" for other words even where it is said well.

The narrator is best heard by PhoWhisper (`mad1999/pho-whisper-small-ct2`), which writes down what was really said: a rest inside a name ("cana đã tập trung") or a wrong tone ("Bì" for "Bỉ") shows at once, where the other Whispers write the right name all the same. If he rests in the wrong place, put a comma in the right one in `SAID_VI`.

The call at the beginning of every morning report ("Báo cáo thiếu úy!") can be changed by itself: `finds.py vi 8 none` records only the call, and `finds_call.py` puts it into all the reports.

## A new line for the soldiers

1. Write it into `js/lines.js`, Vietnamese and English. A new wording goes to the end of its line, a new line to the end of `LINES`. Men never say "tôi", "mình", "I" or "me". A line called to men who are working nearby goes into `CALL` in `cast.py`, a whispered one into `LOW`; everything else is yelled.
2. Record it in both languages. The men are the same six as before, because their samples are in `men/`. Nothing of the Army Voice Pack is needed. If only a wording was added, record the whole line again: `add.py` replaces a line as a whole.

   ```
   pip install qwen-tts voxcpm faster-whisper librosa
   export HF_HUB_DISABLE_XET=1      # only where Hugging Face's fast download is blocked
   hf download Qwen/Qwen3-TTS-12Hz-1.7B-Base; hf download openbmb/VoxCPM2
   cd tools/voice
   LINES=mykey,r_mycall python shout.py /tmp/en        # English
   LINES=mykey,r_mycall python shout_vi.py /tmp/vi     # Vietnamese
   ```
3. Let the machine listen. It names the clips it does not understand; record those again with another seed into another folder and keep the better take.

   ```
   python hear.py vi /tmp/vi
   AGAIN=3-mykey-0,1-mykey-1 SEED=21 python shout_vi.py /tmp/vi2
   python better.py vi /tmp/vi /tmp/vi2
   ```
4. Put them into the game.

   ```
   python pack.py vi /tmp/vi /tmp/vi.bin && python add.py ../../assets/voice/vi.bin /tmp/vi.bin
   python pack.py en /tmp/en /tmp/en.bin && python add.py ../../assets/voice/en.bin /tmp/en.bin
   npm test      # says so if a line has no voice
   ```

## Other words for lines that exist

Change them in `js/lines.js`. `reword.py` names the clips whose words are new, and keeps every other clip as it is. `HEAD` is the commit before the change.

```
AGAIN=$(python reword.py vi HEAD) python shout_vi.py /tmp/vi && cp /tmp/jobs-vi.json /tmp/vi/jobs.json
python hear.py vi /tmp/vi       # and better.py, as above
python pack.py vi /tmp/vi /tmp/vi.bin && python reword.py vi HEAD /tmp/vi.bin ../../assets/voice/vi.bin
```

Do not listen while `shout_vi.py` is still running: together they need more than 15 GB.

If `en.bin` or `vi.bin` is in conflict when merging: take the one from `main`, then run `add.py` once more with your small file.

Both voice programs need about 12 GB of memory, so run one after the other. A handful of lines takes a few minutes without a graphics card.
