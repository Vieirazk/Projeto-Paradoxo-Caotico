from flask import Flask, render_template, request, jsonify, session, send_from_directory
import json, os, uuid, time
from datetime import datetime
from functools import wraps

app = Flask(__name__)
app.secret_key = 'paradoxo_caotico_nexo_2024_arkakey'

BASE = os.path.dirname(__file__)
DATA_FILE = os.path.join(BASE, 'data.json')
UPLOAD_FOLDER = os.path.join(BASE, 'static', 'uploads')
ALLOWED = {'png','jpg','jpeg','gif','webp'}
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

MASTER_PASSWORD = 'paradoxo2024'

DEFAULT_LORE = """Num mundo permeado por brechas na Membrana, uma tensão invisível paira, alimentada pelos sentimentos sombrios que enfraquece a barreira entre realidade e plano paranormal. deuses, com domínio sobre elementos primordiais, tramam expandir impérios, moldando o destino humano. O "PARADOXO CAÓTICO", último bastião contra a invasão paranormal, enfrenta a missão árdua de erradicar criaturas infiltradas.

Intrigas nos corredores da ordem surgem, membros questionam sua própria natureza. Enquanto a sociedade humana ignora a ameaça paranormal, dilemas éticos sobre o extermínio de criaturas se desenrolam.

deuses observam o "PARADOXO CAÓTICO", buscando manipular a ordem. Batalhas no plano terreno e paranormal testam alianças e traições, desafiando a resistência do grupo.

Com a Membrana enfraquecendo, os limites entre bem e mal se tornam tênues. A saga explora complexidades morais e sacrifícios para preservar a ordem.

Uma linhagem especial, os "semideuses", herda potencialidades sobre-humanas ligadas aos deuses progenitores. Sua verdadeira natureza é desbloqueada ao alcançar objetivos específicos do deus ao qual estão vinculados.

A dualidade entre herança divina e interação com o paranormal adiciona complexidade. Semideuses, catalisadores de mudanças, enfrentam desafios épicos e questionam o propósito de sua existência.

Semideuses podem ser aliados ou ameaças, dependendo das intenções de seus deuses progenitores. O "PARADOXO CAÓTICO" depende deles, apesar da possibilidade de traição.

A verdade sobre os motivos dos semideuses permanece um mistério, gerando tensão e questionamentos éticos. A linha tênue entre herói e ameaça se torna central.

O "PARADOXO CAÓTICO" enfrenta dilemas éticos, alianças instáveis e a constante ameaça paranormal. A organização torna-se guardiã das fronteiras entre os mundos, moldando o destino humano em meio à turbulência paranormal. O futuro, nas mãos do "PARADOXO CAÓTICO", é incerto, onde a salvação e perdição se entrelaçam entre o conhecido e o paranormal."""


# Campos que pertencem ao "espírito"/alma — ao trocar de variante, esses campos
# vêm da variante ativa. 'photo' agora também é por-alma.
VARIANT_FIELDS = [
    'name', 'alias', 'classe', 'subclasse', 'nivel', 'nex',
    'vinculo', 'idade', 'nacionalidade', 'sexo', 'tamanho',
    'peso', 'ocupacao', 'transcendencia', 'personalidade',
    'historia', 'color', 'photo',
    'status', 'atributos', 'pericias', 'habilidades', 'inventario'
]


# ── THEMES ─────────────────────────────────────────────────────────────────
THEMES = ['blood', 'abyssal', 'gold', 'paranormal', 'cinder', 'verdant', 'frost', 'inferno']


def load_data():
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            d = json.load(f)
    else:
        d = {}
    d.setdefault('users', [])
    d.setdefault('characters', [])
    d.setdefault('sessions', [])
    d.setdefault('dice_log', [])
    d.setdefault('lore', DEFAULT_LORE)
    d.setdefault('notes', [])
    d.setdefault('logs', [])
    d.setdefault('gallery', [])
    d.setdefault('notifications', [])
    d.setdefault('custom_achievements', [])  # criadas pelo Mestre
    d.setdefault('stats', {
        'total_dice_rolls': 0,
        'total_crits': 0,
        'total_fumbles': 0,
        'sessions_total': 0,
        'creatures_defeated': 0,
        'characters_fallen': 0,
        'soul_switches': 0,
    })
    # remove qualquer chave de combate antiga
    if 'combat' in d:
        d.pop('combat', None)
    # Migrar usuários: garantir tema
    for u in d['users']:
        u.setdefault('theme', 'blood')
        u.setdefault('counters', {'soul_switches': 0, 'dice_rolls': 0, 'notes_posted': 0})
        # remove old auto-achievements list (system ones obsoletos)
        if 'achievements' in u:
            u.pop('achievements', None)
    # migração: garantir que cada personagem tenha campos novos
    for c in d['characters']:
        c.setdefault('variants', [])
        c.setdefault('active_variant', 'main')
        c.setdefault('dead', False)
        c.setdefault('death_date', None)
        c.setdefault('awarded_achievements', [])  # ids de custom_achievements concedidas
        # garante que cada variante tenha seu próprio campo photo (vazio por padrão)
        for v in c.get('variants', []):
            v.setdefault('photo', '')
    return d


def empty_buff():
    return {
        'pv_max': 0, 'pe_max': 0, 'san_max': 0,
        'pr': 0, 'defesa': 0, 'dano': 0,
        'forca': 0, 'agilidade': 0, 'vigor': 0,
        'intelectualidade': 0, 'presenca': 0, 'tecnica': 0,
    }


def aggregate_buffs(char, data=None):
    """Soma os buffs de todas as conquistas concedidas ao personagem."""
    if data is None:
        data = load_data()
    buff = empty_buff()
    awarded_ids = char.get('awarded_achievements', []) or []
    customs = data.get('custom_achievements', []) or []
    for ach in customs:
        if ach.get('id') not in awarded_ids:
            continue
        b = ach.get('buff', {}) or {}
        for k in buff:
            try:
                buff[k] += int(b.get(k, 0) or 0)
            except (TypeError, ValueError):
                pass
    return buff


def save_data(data):
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def add_log(action, target='', details=''):
    data = load_data()
    data['logs'].insert(0, {
        'id': str(uuid.uuid4()),
        'player': session.get('user', '???'),
        'role': session.get('role', 'player'),
        'action': action,
        'target': target,
        'details': details,
        'time': datetime.now().strftime('%H:%M'),
        'date': datetime.now().strftime('%d/%m'),
        'timestamp': time.time()
    })
    data['logs'] = data['logs'][:200]
    save_data(data)


def push_notification(kind, text, target='', actor=None):
    """Adiciona uma notificação leve para todos os jogadores online verem."""
    data = load_data()
    note = {
        'id': str(uuid.uuid4()),
        'kind': kind,            # 'dice' | 'edit' | 'note' | 'death' | 'soul' | 'achievement'
        'text': text,
        'target': target,
        'actor': actor or session.get('user', '???'),
        'time': datetime.now().strftime('%H:%M'),
        'timestamp': time.time(),
    }
    data['notifications'].insert(0, note)
    data['notifications'] = data['notifications'][:80]
    save_data(data)


def push_achievement_notification(target_player, char_name, ach):
    """Notifica o jogador-dono que recebeu uma conquista nova."""
    data = load_data()
    data['notifications'].insert(0, {
        'id': str(uuid.uuid4()),
        'kind': 'achievement',
        'text': f"{ach.get('icon','🏆')} {char_name} desbloqueou: {ach.get('title','Conquista')}",
        'target': target_player,
        'actor': target_player,
        'time': datetime.now().strftime('%H:%M'),
        'timestamp': time.time(),
    })
    data['notifications'] = data['notifications'][:80]
    save_data(data)


def increment_user_counter(user_name, counter, amount=1):
    data = load_data()
    user = next((u for u in data['users'] if u['name'].lower() == user_name.lower()), None)
    if not user:
        return
    user.setdefault('counters', {})
    user['counters'][counter] = user['counters'].get(counter, 0) + amount
    save_data(data)
    return user['counters'][counter]


def current_user():
    return session.get('user')

def is_master():
    return session.get('role') == 'master'

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not current_user():
            return jsonify({'error': 'Não autenticado'}), 401
        return f(*args, **kwargs)
    return decorated

def master_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not is_master():
            return jsonify({'error': 'Acesso negado - apenas Mestre'}), 403
        return f(*args, **kwargs)
    return decorated


def get_active_view(char, data=None):
    """Retorna uma cópia 'achatada' do personagem com os campos da variante ativa
    sobrescrevendo os do tronco principal. O resultado também inclui metadados
    de variante (variants, active_variant, dead, death_date) e os buffs aplicados."""
    av = char.get('active_variant', 'main')
    view = dict(char)
    if av and av != 'main':
        variant = next((v for v in char.get('variants', []) if v.get('id') == av), None)
        if variant:
            for k in VARIANT_FIELDS:
                if k in variant:
                    # photo só sobrescreve se a variante tiver foto definida
                    if k == 'photo' and not variant.get('photo'):
                        continue
                    view[k] = variant[k]
    # Anexa buffs agregados (para frontend)
    view['applied_buffs'] = aggregate_buffs(char, data)
    return view


def write_to_active(char, updates):
    """Aplica updates ao personagem. Campos VARIANT_FIELDS vão para a variante
    ativa; o restante vai para o tronco compartilhado."""
    av = char.get('active_variant', 'main')
    if av == 'main' or not av:
        target_variant = None
    else:
        target_variant = next((v for v in char.get('variants', []) if v.get('id') == av), None)
    for k, v in updates.items():
        if k in VARIANT_FIELDS and target_variant is not None:
            target_variant[k] = v
        else:
            char[k] = v
    return char


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/static/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)


# ── AUTH ───────────────────────────────────────────────────────────────────
@app.route('/api/auth/login', methods=['POST'])
def login():
    d = request.json
    name = (d.get('name') or '').strip()
    role = d.get('role', 'player')
    password = d.get('password', '')

    if not name:
        return jsonify({'error': 'Nome obrigatório'}), 400

    if role == 'master' and password != MASTER_PASSWORD:
        return jsonify({'error': 'Senha incorreta'}), 403

    data = load_data()
    user = next((u for u in data['users'] if u['name'].lower() == name.lower()), None)
    if not user:
        user = {
            'id': str(uuid.uuid4()), 'name': name, 'role': role,
            'theme': 'blood', 'achievements': [],
            'counters': {'soul_switches': 0, 'dice_rolls': 0, 'notes_posted': 0},
            'created_at': time.time()
        }
        data['users'].append(user)
    else:
        if role == 'master':
            user['role'] = 'master'
        user.setdefault('theme', 'blood')
        user.setdefault('achievements', [])
        user.setdefault('counters', {'soul_switches': 0, 'dice_rolls': 0, 'notes_posted': 0})
    save_data(data)

    session['user'] = user['name']
    session['user_id'] = user['id']
    session['role'] = role  # session role drives current permissions

    add_log(f"Entrou como {role}")
    return jsonify({'ok': True, 'name': user['name'], 'role': role, 'theme': user.get('theme', 'blood')})


@app.route('/api/auth/logout', methods=['POST'])
def logout():
    if current_user():
        add_log("Saiu do nexo")
    session.clear()
    return jsonify({'ok': True})


@app.route('/api/auth/me')
def me():
    if not current_user():
        return jsonify({'logged_in': False})
    data = load_data()
    user = next((u for u in data['users'] if u['name'].lower() == current_user().lower()), None)
    return jsonify({
        'logged_in': True,
        'name': current_user(),
        'role': session.get('role'),
        'id': session.get('user_id'),
        'theme': (user or {}).get('theme', 'blood'),
        'achievements': (user or {}).get('achievements', []),
    })


@app.route('/api/auth/users')
def list_users():
    data = load_data()
    return jsonify([{'name': u['name'], 'role': u['role'], 'theme': u.get('theme', 'blood')} for u in data['users']])


# ── THEMES (per-user palette) ─────────────────────────────────────────────
@app.route('/api/auth/theme', methods=['POST'])
@login_required
def set_theme():
    body = request.json or {}
    theme = body.get('theme', 'blood')
    if theme not in THEMES:
        return jsonify({'error': 'Tema desconhecido'}), 400
    data = load_data()
    user = next((u for u in data['users'] if u['name'].lower() == current_user().lower()), None)
    if not user:
        return jsonify({'error': 'Usuário não encontrado'}), 404
    user['theme'] = theme
    save_data(data)
    return jsonify({'ok': True, 'theme': theme})


# ── SESSIONS ───────────────────────────────────────────────────────────────
@app.route('/api/sessions', methods=['GET'])
def get_sessions():
    data = load_data()
    return jsonify(sorted(data['sessions'], key=lambda s: s.get('date', '')))


@app.route('/api/sessions', methods=['POST'])
@login_required
@master_required
def create_session():
    d = request.json
    data = load_data()
    sess = {
        'id': str(uuid.uuid4()),
        'title': d.get('title', ''),
        'date': d.get('date', ''),
        'time': d.get('time', ''),
        'local': d.get('local', ''),
        'desc': d.get('desc', ''),
        'cover': '',
        'created_at': time.time()
    }
    data['sessions'].append(sess)
    data['stats']['sessions_total'] = data['stats'].get('sessions_total', 0) + 1
    save_data(data)
    add_log(f"Criou sessão: {sess['title']}")
    return jsonify(sess)


@app.route('/api/sessions/<sid>', methods=['DELETE'])
@login_required
@master_required
def delete_session(sid):
    data = load_data()
    sess = next((s for s in data['sessions'] if s['id'] == sid), None)
    data['sessions'] = [s for s in data['sessions'] if s['id'] != sid]
    save_data(data)
    if sess:
        add_log(f"Removeu sessão: {sess['title']}")
    return jsonify({'ok': True})


@app.route('/api/sessions/<sid>/cover', methods=['POST'])
@login_required
@master_required
def upload_cover(sid):
    data = load_data()
    sess = next((s for s in data['sessions'] if s['id'] == sid), None)
    if not sess:
        return jsonify({'error': 'Sessão não encontrada'}), 404
    if 'cover' not in request.files:
        return jsonify({'error': 'Sem arquivo'}), 400
    f = request.files['cover']
    ext = f.filename.rsplit('.', 1)[-1].lower() if '.' in f.filename else ''
    if ext not in ALLOWED:
        return jsonify({'error': 'Formato inválido'}), 400
    fname = f'cover_{sid}.{ext}'
    f.save(os.path.join(UPLOAD_FOLDER, fname))
    sess['cover'] = f'/static/uploads/{fname}'
    save_data(data)
    add_log(f"Atualizou capa: {sess['title']}")
    return jsonify({'cover': sess['cover']})


# ── CHARACTERS ─────────────────────────────────────────────────────────────
@app.route('/api/characters', methods=['GET'])
def get_characters():
    data = load_data()
    return jsonify([get_active_view(c) for c in data['characters']])


@app.route('/api/characters', methods=['POST'])
@login_required
@master_required
def create_character():
    d = request.json
    data = load_data()
    char = {
        'id': str(uuid.uuid4()),
        'name': d.get('name', 'Novo Personagem'),
        'alias': d.get('alias', '???'),
        'classe': d.get('classe', 'A definir'),
        'subclasse': d.get('subclasse', '—'),
        'nivel': d.get('nivel', 1),
        'nex': d.get('nex', 0),
        'vinculo': d.get('vinculo', '—'),
        'idade': d.get('idade', '—'),
        'nacionalidade': d.get('nacionalidade', '—'),
        'sexo': d.get('sexo', '—'),
        'tamanho': d.get('tamanho', '—'),
        'peso': d.get('peso', '—'),
        'ocupacao': d.get('ocupacao', 'Agente da Ordem'),
        'transcendencia': d.get('transcendencia', '—'),
        'personalidade': d.get('personalidade', ''),
        'historia': d.get('historia', ''),
        'player_name': d.get('player_name', ''),
        'color': d.get('color', '#8b0000'),
        'photo': '',
        'status': {'pv': 100, 'pvMax': 100, 'pe': 50, 'peMax': 50, 'san': 100, 'sanMax': 100, 'pr': 0, 'defesa': 10, 'deslocamento': '9m', 'danoFisico': '1d6'},
        'atributos': {'forca': 10, 'presenca': 10, 'vigor': 10, 'intelectualidade': 10, 'agilidade': 10, 'tecnica': 10},
        'pericias': [],
        'habilidades': [],
        'inventario': [],
        # ─── Novos campos ───
        'variants': [],
        'active_variant': 'main',
        'dead': False,
        'death_date': None,
        'created_at': time.time()
    }
    data['characters'].append(char)
    save_data(data)
    add_log(f"Criou personagem: {char['name']}", target=char['player_name'])
    return jsonify(get_active_view(char))


@app.route('/api/characters/<cid>', methods=['GET'])
def get_character(cid):
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    if not char:
        return jsonify({'error': 'Não encontrado'}), 404
    return jsonify(get_active_view(char))


@app.route('/api/characters/<cid>', methods=['PUT'])
@login_required
def update_character(cid):
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    if not char:
        return jsonify({'error': 'Não encontrado'}), 404

    uname = current_user()
    can_edit = is_master() or (char.get('player_name', '').lower() == uname.lower())
    if not can_edit:
        return jsonify({'error': 'Sem permissão'}), 403

    # Bloqueio: personagem morto só pode ser editado pelo Mestre
    if char.get('dead') and not is_master():
        return jsonify({'error': 'Este personagem está morto. Apenas o Mestre pode editar.'}), 403

    d = request.json
    master_only = ['player_name', 'dead', 'death_date']  # variants é gerenciado por endpoints próprios
    changes = []

    # Constrói view ativa para comparar mudanças (para gerar log decente)
    view_before = get_active_view(char)

    for k, v in d.items():
        if k in master_only and not is_master():
            continue
        if k in ('variants', 'active_variant'):
            continue  # gerenciados por endpoints específicos
        old = view_before.get(k)
        if k == 'status' and isinstance(v, dict) and isinstance(old, dict):
            for sk, sv in v.items():
                if old.get(sk) != sv:
                    changes.append(f"{sk.upper()}: {old.get(sk)}→{sv}")
            write_to_active(char, {'status': v})
        else:
            if old != v and k not in ('status',):
                changes.append(k)
            write_to_active(char, {k: v})

    save_data(data)
    if changes:
        add_log(f"Editou ficha: {get_active_view(char)['name']}",
                target=get_active_view(char)['name'], details=', '.join(changes[:6]))
        push_notification('edit', f"{uname} editou {get_active_view(char)['name']}", target=get_active_view(char)['name'])

    return jsonify(get_active_view(char))


@app.route('/api/characters/<cid>', methods=['DELETE'])
@login_required
@master_required
def delete_character(cid):
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    data['characters'] = [c for c in data['characters'] if c['id'] != cid]
    save_data(data)
    if char:
        add_log(f"Removeu personagem: {get_active_view(char).get('name','?')}")
    return jsonify({'ok': True})


@app.route('/api/characters/<cid>/photo', methods=['POST'])
@login_required
def upload_photo(cid):
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    if not char:
        return jsonify({'error': 'Não encontrado'}), 404
    uname = current_user()
    if not is_master() and char.get('player_name', '').lower() != uname.lower():
        return jsonify({'error': 'Sem permissão'}), 403
    if char.get('dead') and not is_master():
        return jsonify({'error': 'Personagem morto. Apenas o Mestre pode editar.'}), 403
    if 'photo' not in request.files:
        return jsonify({'error': 'Sem arquivo'}), 400
    f = request.files['photo']
    ext = f.filename.rsplit('.', 1)[-1].lower() if '.' in f.filename else ''
    if ext not in ALLOWED:
        return jsonify({'error': 'Formato inválido'}), 400
    fname = f'char_{cid}.{ext}'
    f.save(os.path.join(UPLOAD_FOLDER, fname))
    char['photo'] = f'/static/uploads/{fname}'
    save_data(data)
    add_log(f"Atualizou foto: {get_active_view(char)['name']}")
    return jsonify({'photo': char['photo']})


# ── VARIANTS (segunda alma / fichas alternativas) ──────────────────────────
@app.route('/api/characters/<cid>/variants', methods=['POST'])
@login_required
@master_required
def create_variant(cid):
    """Mestre cria uma nova variante. Body opcional:
        { name, alias, color, copy_from: 'main'|'<variant_id>'|null }
    Se copy_from for fornecido, copia a ficha daquela origem como base; senão, cria em branco."""
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    if not char:
        return jsonify({'error': 'Não encontrado'}), 404

    body = request.json or {}
    new_id = str(uuid.uuid4())

    # Origem para cópia
    src = None
    if body.get('copy_from') == 'main':
        src = char
    elif body.get('copy_from'):
        src = next((v for v in char.get('variants', []) if v.get('id') == body['copy_from']), None)

    new_variant = {'id': new_id}
    for k in VARIANT_FIELDS:
        if src is not None and k in src:
            # copia profunda manual para dict/list
            v = src[k]
            if isinstance(v, dict):
                new_variant[k] = dict(v)
            elif isinstance(v, list):
                new_variant[k] = json.loads(json.dumps(v))
            else:
                new_variant[k] = v

    # Override com nome/alias/cor opcionais
    if body.get('name'):
        new_variant['name'] = body['name']
    if body.get('alias'):
        new_variant['alias'] = body['alias']
    if body.get('color'):
        new_variant['color'] = body['color']

    # Defaults caso não tenha base
    new_variant.setdefault('name', 'Nova Alma')
    new_variant.setdefault('alias', '???')
    new_variant.setdefault('classe', 'A definir')
    new_variant.setdefault('subclasse', '—')
    new_variant.setdefault('nivel', char.get('nivel', 1))
    new_variant.setdefault('nex', char.get('nex', 0))
    new_variant.setdefault('vinculo', '—')
    new_variant.setdefault('idade', '—')
    new_variant.setdefault('nacionalidade', '—')
    new_variant.setdefault('sexo', '—')
    new_variant.setdefault('tamanho', '—')
    new_variant.setdefault('peso', '—')
    new_variant.setdefault('ocupacao', 'Agente da Ordem')
    new_variant.setdefault('transcendencia', '—')
    new_variant.setdefault('personalidade', '')
    new_variant.setdefault('historia', '')
    new_variant.setdefault('color', '#5a0060')
    new_variant.setdefault('status', {'pv': 100, 'pvMax': 100, 'pe': 50, 'peMax': 50,
                                      'san': 100, 'sanMax': 100, 'pr': 0, 'defesa': 10,
                                      'deslocamento': '9m', 'danoFisico': '1d6'})
    new_variant.setdefault('atributos', {'forca': 10, 'presenca': 10, 'vigor': 10,
                                         'intelectualidade': 10, 'agilidade': 10, 'tecnica': 10})
    new_variant.setdefault('pericias', [])
    new_variant.setdefault('habilidades', [])
    new_variant.setdefault('inventario', [])

    char.setdefault('variants', []).append(new_variant)
    save_data(data)
    add_log(f"Criou variante (alma): {new_variant['name']}", target=char.get('name', '?'))
    return jsonify({'variant': new_variant, 'character': get_active_view(char)})


@app.route('/api/characters/<cid>/variants/<vid>', methods=['DELETE'])
@login_required
@master_required
def delete_variant(cid, vid):
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    if not char:
        return jsonify({'error': 'Não encontrado'}), 404
    before = len(char.get('variants', []))
    char['variants'] = [v for v in char.get('variants', []) if v.get('id') != vid]
    if char.get('active_variant') == vid:
        char['active_variant'] = 'main'
    save_data(data)
    if len(char['variants']) < before:
        add_log("Removeu variante (alma)", target=get_active_view(char)['name'])
    return jsonify({'ok': True, 'character': get_active_view(char)})


@app.route('/api/characters/<cid>/active-variant', methods=['POST'])
@login_required
def switch_variant(cid):
    """Troca a alma ativa. Body: { variant_id: 'main' | '<uuid>' }
    Permitido para o Mestre OU para o jogador dono do personagem."""
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    if not char:
        return jsonify({'error': 'Não encontrado'}), 404
    uname = current_user()
    if not is_master() and char.get('player_name', '').lower() != uname.lower():
        return jsonify({'error': 'Sem permissão'}), 403
    if char.get('dead') and not is_master():
        return jsonify({'error': 'Personagem morto.'}), 403

    body = request.json or {}
    target = body.get('variant_id', 'main')
    if target != 'main':
        # valida
        if not any(v.get('id') == target for v in char.get('variants', [])):
            return jsonify({'error': 'Variante não encontrada'}), 404
    char['active_variant'] = target
    data['stats']['soul_switches'] = data['stats'].get('soul_switches', 0) + 1
    save_data(data)
    view = get_active_view(char)
    add_log(f"Trocou de alma → {view['name']}", target=view['name'])
    push_notification('soul', f"{uname} trocou para a alma '{view['name']}'", target=view['name'])

    # Contador (estatística)
    if uname:
        increment_user_counter(uname, 'soul_switches', 1)

    return jsonify({'character': view})


# ── DEATH (mestre marca morte/vida) ────────────────────────────────────────
@app.route('/api/characters/<cid>/death', methods=['POST'])
@login_required
@master_required
def toggle_death(cid):
    """Body: { dead: true|false }"""
    data = load_data()
    char = next((c for c in data['characters'] if c['id'] == cid), None)
    if not char:
        return jsonify({'error': 'Não encontrado'}), 404
    body = request.json or {}
    dead = bool(body.get('dead'))
    char['dead'] = dead
    if dead:
        char['death_date'] = datetime.now().strftime('%d/%m/%Y %H:%M')
        data['stats']['characters_fallen'] = data['stats'].get('characters_fallen', 0) + 1
        add_log(f"⚰ Marcou como MORTO: {get_active_view(char)['name']}",
                target=get_active_view(char)['name'])
        push_notification('death', f"⚰ {get_active_view(char)['name']} caiu em serviço",
                          target=get_active_view(char)['name'])
    else:
        char['death_date'] = None
        add_log(f"✦ RESSUSCITOU: {get_active_view(char)['name']}",
                target=get_active_view(char)['name'])
    save_data(data)
    return jsonify(get_active_view(char))


# ── LORE ───────────────────────────────────────────────────────────────────
@app.route('/api/lore', methods=['GET'])
def get_lore():
    data = load_data()
    return jsonify({'lore': data.get('lore', DEFAULT_LORE)})


@app.route('/api/lore', methods=['PUT'])
@login_required
@master_required
def update_lore():
    data = load_data()
    data['lore'] = request.json.get('lore', '')
    save_data(data)
    add_log("Atualizou a Lore")
    return jsonify({'ok': True})


# ── DICE ───────────────────────────────────────────────────────────────────
@app.route('/api/dice/log', methods=['GET'])
def get_dice_log():
    data = load_data()
    return jsonify(data['dice_log'][:60])


@app.route('/api/dice/roll', methods=['POST'])
@login_required
def roll_dice():
    import random
    d = request.json
    sides = int(d.get('sides', 20))
    count = min(int(d.get('count', 1)), 20)
    mod = int(d.get('mod', 0))
    label = (d.get('label') or '').strip()

    rolls = [random.randint(1, sides) for _ in range(count)]
    total = sum(rolls) + mod
    is_crit = (count == 1 and rolls[0] == sides)
    is_fumble = (count == 1 and rolls[0] == 1)

    entry = {
        'id': str(uuid.uuid4()),
        'player': current_user(),
        'sides': sides,
        'count': count,
        'mod': mod,
        'rolls': rolls,
        'total': total,
        'is_crit': is_crit,
        'is_fumble': is_fumble,
        'label': label,
        'time': datetime.now().strftime('%H:%M'),
        'timestamp': time.time()
    }
    data = load_data()
    data['dice_log'].insert(0, entry)
    data['dice_log'] = data['dice_log'][:80]
    # stats
    data['stats']['total_dice_rolls'] = data['stats'].get('total_dice_rolls', 0) + count
    if is_crit: data['stats']['total_crits'] = data['stats'].get('total_crits', 0) + 1
    if is_fumble: data['stats']['total_fumbles'] = data['stats'].get('total_fumbles', 0) + 1
    save_data(data)

    extra = ''
    if is_crit: extra = ' ✦ CRÍTICO!'
    elif is_fumble: extra = ' ✕ FUMBLE'
    label_str = f" [{label}]" if label else ''
    mod_str = f"+{mod}" if mod>0 else (str(mod) if mod<0 else '')
    add_log(f"Rolou {count}d{sides}{mod_str}{label_str}",
            details=f"Resultado: {total} (rolls: {rolls}){extra}")

    # Notificações + estatística por jogador
    uname = current_user()
    notif_text = f"🎲 {uname} rolou {count}d{sides}{mod_str} = {total}{extra}"
    push_notification('dice', notif_text)
    if uname:
        increment_user_counter(uname, 'dice_rolls', count)

    return jsonify(entry)


@app.route('/api/dice/clear', methods=['DELETE'])
@login_required
@master_required
def clear_dice_log():
    data = load_data()
    data['dice_log'] = []
    save_data(data)
    add_log("Limpou registro de dados")
    return jsonify({'ok': True})


# ── NOTES ──────────────────────────────────────────────────────────────────
@app.route('/api/notes', methods=['GET'])
@login_required
def get_notes():
    data = load_data()
    return jsonify(data['notes'])


@app.route('/api/notes', methods=['POST'])
@login_required
def add_note():
    text = (request.form.get('text') or '').strip()
    image_url = ''
    if 'image' in request.files:
        f = request.files['image']
        if f.filename:
            ext = f.filename.rsplit('.', 1)[-1].lower() if '.' in f.filename else ''
            if ext in ALLOWED:
                fname = f'note_{uuid.uuid4().hex}.{ext}'
                f.save(os.path.join(UPLOAD_FOLDER, fname))
                image_url = f'/static/uploads/{fname}'
    if not text and not image_url:
        return jsonify({'error': 'Mensagem ou imagem obrigatória'}), 400
    note = {
        'id': str(uuid.uuid4()),
        'player': current_user(),
        'text': text,
        'image': image_url,
        'time': datetime.now().strftime('%d/%m %H:%M'),
        'timestamp': time.time()
    }
    data = load_data()
    data['notes'].insert(0, note)
    data['notes'] = data['notes'][:200]
    save_data(data)
    add_log("Postou no mural", details=text[:60] if text else '(imagem)')
    push_notification('note', f"✎ {current_user()} postou no mural")

    # Estatística
    uname = current_user()
    if uname:
        increment_user_counter(uname, 'notes_posted', 1)
    return jsonify(note)


@app.route('/api/notes/<nid>', methods=['DELETE'])
@login_required
def delete_note(nid):
    data = load_data()
    note = next((n for n in data['notes'] if n['id'] == nid), None)
    if not note:
        return jsonify({'error': 'Não encontrada'}), 404
    if not is_master() and note['player'].lower() != current_user().lower():
        return jsonify({'error': 'Sem permissão'}), 403
    data['notes'] = [n for n in data['notes'] if n['id'] != nid]
    save_data(data)
    add_log("Removeu anotação")
    return jsonify({'ok': True})


# ── LOGS (master only) ─────────────────────────────────────────────────────
@app.route('/api/logs', methods=['GET'])
@login_required
@master_required
def get_logs():
    data = load_data()
    return jsonify(data['logs'][:120])


@app.route('/api/logs/clear', methods=['DELETE'])
@login_required
@master_required
def clear_logs():
    data = load_data()
    data['logs'] = []
    save_data(data)
    return jsonify({'ok': True})


# ── GALLERY ───────────────────────────────────────────────────────────────
@app.route('/api/gallery', methods=['GET'])
def get_gallery():
    data = load_data()
    cid = request.args.get('character_id', '')
    items = data.get('gallery', [])
    if cid:
        items = [i for i in items if i.get('character_id') == cid]
    return jsonify(sorted(items, key=lambda i: i.get('timestamp', 0), reverse=True))


@app.route('/api/gallery', methods=['POST'])
@login_required
def add_gallery():
    if 'image' not in request.files:
        return jsonify({'error': 'Sem arquivo'}), 400
    f = request.files['image']
    ext = f.filename.rsplit('.', 1)[-1].lower() if '.' in f.filename else ''
    if ext not in ALLOWED:
        return jsonify({'error': 'Formato inválido'}), 400
    fname = f'gal_{uuid.uuid4().hex}.{ext}'
    f.save(os.path.join(UPLOAD_FOLDER, fname))
    title = (request.form.get('title') or '').strip() or 'Sem título'
    desc = (request.form.get('desc') or '').strip()
    char_id = (request.form.get('character_id') or '').strip()
    item = {
        'id': str(uuid.uuid4()),
        'image': f'/static/uploads/{fname}',
        'title': title,
        'desc': desc,
        'character_id': char_id,
        'player': current_user(),
        'time': datetime.now().strftime('%d/%m %H:%M'),
        'timestamp': time.time(),
    }
    data = load_data()
    data.setdefault('gallery', []).insert(0, item)
    save_data(data)
    add_log(f"Postou na galeria: {title}")
    push_notification('gallery', f"🎨 {current_user()} postou na galeria: {title}")
    return jsonify(item)


@app.route('/api/gallery/<gid>', methods=['DELETE'])
@login_required
def delete_gallery(gid):
    data = load_data()
    item = next((i for i in data.get('gallery', []) if i['id'] == gid), None)
    if not item:
        return jsonify({'error': 'Não encontrada'}), 404
    if not is_master() and item.get('player', '').lower() != current_user().lower():
        return jsonify({'error': 'Sem permissão'}), 403
    data['gallery'] = [i for i in data.get('gallery', []) if i['id'] != gid]
    save_data(data)
    return jsonify({'ok': True})


# ── NOTIFICATIONS (real-time bells) ───────────────────────────────────────
@app.route('/api/notifications', methods=['GET'])
@login_required
def get_notifications():
    """Retorna apenas notificações posteriores ao timestamp 'since'."""
    data = load_data()
    try:
        since = float(request.args.get('since', '0'))
    except ValueError:
        since = 0
    items = [n for n in data.get('notifications', []) if n.get('timestamp', 0) > since]
    return jsonify(items[:30])


# ── STATS (master dashboard) ──────────────────────────────────────────────
@app.route('/api/stats', methods=['GET'])
@login_required
def get_stats():
    data = load_data()
    s = dict(data.get('stats', {}))
    s['characters_alive'] = sum(1 for c in data['characters'] if not c.get('dead'))
    s['characters_dead']  = sum(1 for c in data['characters'] if c.get('dead'))
    s['notes_total']      = len(data.get('notes', []))
    s['users_total']      = len(data.get('users', []))
    s['gallery_total']    = len(data.get('gallery', []))
    s['variants_total']   = sum(len(c.get('variants', [])) for c in data['characters'])
    # Top players by dice rolled
    s['top_players'] = sorted(
        [{'name': u['name'], 'rolls': (u.get('counters') or {}).get('dice_rolls', 0)}
         for u in data['users']],
        key=lambda x: x['rolls'], reverse=True)[:8]
    return jsonify(s)


@app.route('/api/stats/creatures', methods=['POST'])
@login_required
@master_required
def increment_creatures():
    body = request.json or {}
    delta = int(body.get('delta', 1))
    data = load_data()
    data['stats']['creatures_defeated'] = max(0, data['stats'].get('creatures_defeated', 0) + delta)
    save_data(data)
    return jsonify({'creatures_defeated': data['stats']['creatures_defeated']})


# ── ACHIEVEMENTS ──────────────────────────────────────────────────────────
@app.route('/api/achievements', methods=['GET'])
@login_required
def list_achievements():
    """Retorna a lista global + as do usuário corrente (e opcionalmente de outro user)."""
    data = load_data()
    target_name = request.args.get('user', current_user())
    user = next((u for u in data['users'] if u['name'].lower() == (target_name or '').lower()), None)
    unlocked = (user or {}).get('achievements', [])
    enriched = []
    for a in ACHIEVEMENTS:
        x = dict(a)
        x['unlocked'] = a['id'] in unlocked
        enriched.append(x)
    return jsonify({
        'user': target_name,
        'achievements': enriched,
        'unlocked_count': len(unlocked),
        'total_count': len(ACHIEVEMENTS),
    })


@app.route('/api/achievements/grant', methods=['POST'])
@login_required
@master_required
def admin_grant():
    """Mestre concede manualmente uma conquista (ex.: 'survived_first_session')."""
    body = request.json or {}
    user_name = body.get('user', '')
    ach_id = body.get('achievement_id', '')
    if not user_name or not ach_id:
        return jsonify({'error': 'user e achievement_id obrigatórios'}), 400
    if grant_achievement(user_name, ach_id):
        add_log(f"Concedeu conquista '{ach_id}'", target=user_name)
        return jsonify({'ok': True})
    return jsonify({'ok': False, 'reason': 'já possuída ou usuário inválido'})


if __name__ == '__main__':
    app.run(debug=True, port=5000, host='0.0.0.0')
