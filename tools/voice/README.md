# Voices

| What | Recorded by | Packed by | In the game |
| --- | --- | --- | --- |
| Soldiers, English | `shout.py`, and clips of the Army Voice Pack | `pack.py en` | `assets/voice/en.bin` |
| Soldiers, Vietnamese | `shout_vi.py` | `pack.py vi` | `assets/voice/vi.bin` |
| Narrator, sergeant Weber | `narrate.py` | `narrate_pack.py`, `narrate_add.py` | `assets/voice/story-*.bin` |
| The commander's file | `finds.py` | `finds_pack.py` | `assets/voice/finds/` |
| Rain | | `rain.py` | `assets/sound/` |
| Music under the map of Europe | | `map_music.sh` | `assets/sound/map.mp3` |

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

If `en.bin` or `vi.bin` is in conflict when merging: take the one from `main`, then run `add.py` once more with your small file.

Both voice programs need about 12 GB of memory, so run one after the other. A handful of lines takes a few minutes without a graphics card.
