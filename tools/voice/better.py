# python better.py <en|vi> <raw folder> <folder of another try> [...]   Listens to other takes of the same clips (shout.py or shout_vi.py with AGAIN=... SEED=...) and moves into the raw folder every one
# that is easier to understand than the clip there. Needs the heard.json that hear.py left in the raw folder. What is still not good enough is named at the end, ready for the next AGAIN=...
import sys, os, json, shutil
from hear import hear_all, off
if __name__ == '__main__':
    lang, raw, tries = sys.argv[1], sys.argv[2], sys.argv[3:]; H = {q[0]: q for q in json.load(open(f'{raw}/heard.json'))}; todo = [(f'{t}/{f}', f[:-4], H[f[:-4]][1]) for t in tries for f in sorted(os.listdir(t)) if f.endswith('.wav') and f[:-4] in H]; n = set()
    for (f, name, _), q in zip(todo, hear_all(lang, todo)):
        rank = lambda q: q[3] - (0.1 if off(q, lang) and q[3] >= 0.9 else 0)
        if rank(q) > rank(H[name]): shutil.copy(f, f'{raw}/{name}.wav'); H[name] = q; n.add(name)
    json.dump(list(H.values()), open(f'{raw}/heard.json', 'w'), ensure_ascii=False); bad = [q for q in H.values() if off(q, lang)]
    for q in bad: print(*q, sep=' | ')
    print(len(todo), 'takes heard,', len(n), 'clips better,', len(bad), 'to do again:', ','.join(q[0] for q in bad))
