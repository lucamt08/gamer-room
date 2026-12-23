// Les langues des mails : les mêmes que l'appli (src/shared/i18n/languages.ts). L'appli annonce la sienne dans
// l'en-tête « Accept-Language » de chaque demande ; absent ou inconnu (vieille version de l'appli) : le français.
//
// Seuls les MAILS sont traduits ici. Les messages d'erreur, eux, partent toujours en français : l'appli les connaît et
// les traduit elle-même (src/main/account/accountServerTexts.ts).
//
// Dans chaque langue : `code` = le sujet du mail d'un code ; {code} est remplacé par les 6 chiffres.

const TEXTES = {
  fr: {
    signature: '— Gamer Room\n(Mail envoyé automatiquement : inutile d’y répondre.)',
    code: 'Ton code Gamer Room : {code}',
    inscription:
      'Bonjour,\n\nVoici ton code pour créer ton compte Gamer Room : {code}\nIl marche pendant 10 minutes.\n\nSi tu n’as rien demandé, ignore ce mail : sans ce code, aucun compte n’est créé.',
    dejaSujet: 'Tu as déjà un compte Gamer Room',
    deja:
      'Bonjour,\n\nQuelqu’un (peut-être toi) a voulu créer un compte Gamer Room avec cette adresse, mais elle en a déjà un.\nPour y entrer : « Se connecter ». Mot de passe perdu : « Mot de passe oublié ».\n\nSi ce n’était pas toi, ignore ce mail : ton compte ne change pas.',
    oubli:
      'Bonjour,\n\nVoici ton code pour choisir un nouveau mot de passe : {code}\nIl marche pendant 10 minutes.\n\nSi tu n’as rien demandé, ignore ce mail : ton mot de passe ne change pas.',
    changeSujet: 'Ton mot de passe Gamer Room a changé',
    change:
      'Bonjour,\n\nLe mot de passe de ton compte Gamer Room vient de changer, et les autres PC ont été déconnectés.\n\nSi ce n’était pas toi, choisis vite un nouveau mot de passe avec « Mot de passe oublié ».',
    effaceSujet: 'Ton compte Gamer Room est effacé',
    efface:
      'Bonjour,\n\nTon compte Gamer Room et tout ce qu’il gardait viennent d’être effacés.\nGamer Room continue de marcher sur ton PC, sans compte.'
  },
  en: {
    signature: '— Gamer Room\n(This email was sent automatically: no need to reply.)',
    code: 'Your Gamer Room code: {code}',
    inscription:
      'Hi,\n\nHere is your code to create your Gamer Room account: {code}\nIt works for 10 minutes.\n\nIf you didn’t ask for anything, ignore this email: without this code, no account is created.',
    dejaSujet: 'You already have a Gamer Room account',
    deja:
      'Hi,\n\nSomeone (maybe you) tried to create a Gamer Room account with this address, but it already has one.\nTo get in, choose “Sign in”. Lost your password? Choose “Forgot password”.\n\nIf it wasn’t you, ignore this email: your account doesn’t change.',
    oubli:
      'Hi,\n\nHere is your code to choose a new password: {code}\nIt works for 10 minutes.\n\nIf you didn’t ask for anything, ignore this email: your password doesn’t change.',
    changeSujet: 'Your Gamer Room password has changed',
    change:
      'Hi,\n\nThe password of your Gamer Room account has just changed, and your other PCs have been signed out.\n\nIf it wasn’t you, quickly choose a new password with “Forgot password”.',
    effaceSujet: 'Your Gamer Room account has been deleted',
    efface: 'Hi,\n\nYour Gamer Room account and everything it stored have just been deleted.\nGamer Room keeps working on your PC, without an account.'
  },
  es: {
    signature: '— Gamer Room\n(Correo enviado automáticamente: no hace falta responder.)',
    code: 'Tu código de Gamer Room: {code}',
    inscription:
      'Hola:\n\nEste es tu código para crear tu cuenta de Gamer Room: {code}\nFunciona durante 10 minutos.\n\nSi no has pedido nada, ignora este correo: sin este código no se crea ninguna cuenta.',
    dejaSujet: 'Ya tienes una cuenta de Gamer Room',
    deja:
      'Hola:\n\nAlguien (quizá tú) ha intentado crear una cuenta de Gamer Room con esta dirección, pero ya tiene una.\nPara entrar: «Iniciar sesión». Si has perdido la contraseña: «Contraseña olvidada».\n\nSi no has sido tú, ignora este correo: tu cuenta no cambia.',
    oubli:
      'Hola:\n\nEste es tu código para elegir una contraseña nueva: {code}\nFunciona durante 10 minutos.\n\nSi no has pedido nada, ignora este correo: tu contraseña no cambia.',
    changeSujet: 'Tu contraseña de Gamer Room ha cambiado',
    change:
      'Hola:\n\nLa contraseña de tu cuenta de Gamer Room acaba de cambiar y se ha cerrado la sesión en los demás PC.\n\nSi no has sido tú, elige enseguida una contraseña nueva con «Contraseña olvidada».',
    effaceSujet: 'Tu cuenta de Gamer Room se ha eliminado',
    efface: 'Hola:\n\nTu cuenta de Gamer Room y todo lo que guardaba se acaban de eliminar.\nGamer Room sigue funcionando en tu PC, sin cuenta.'
  },
  de: {
    signature: '— Gamer Room\n(Diese E-Mail wurde automatisch verschickt: Du musst nicht antworten.)',
    code: 'Dein Gamer-Room-Code: {code}',
    inscription:
      'Hallo,\n\nhier ist dein Code, um dein Gamer-Room-Konto zu erstellen: {code}\nEr gilt 10 Minuten.\n\nWenn du nichts angefordert hast, ignoriere diese E-Mail: Ohne diesen Code wird kein Konto erstellt.',
    dejaSujet: 'Du hast schon ein Gamer-Room-Konto',
    deja:
      'Hallo,\n\njemand (vielleicht du) wollte mit dieser Adresse ein Gamer-Room-Konto erstellen, aber es gibt schon eins.\nSo kommst du hinein: „Anmelden“. Passwort verloren: „Passwort vergessen“.\n\nWenn du das nicht warst, ignoriere diese E-Mail: An deinem Konto ändert sich nichts.',
    oubli:
      'Hallo,\n\nhier ist dein Code, um ein neues Passwort zu wählen: {code}\nEr gilt 10 Minuten.\n\nWenn du nichts angefordert hast, ignoriere diese E-Mail: Dein Passwort ändert sich nicht.',
    changeSujet: 'Dein Gamer-Room-Passwort wurde geändert',
    change:
      'Hallo,\n\ndas Passwort deines Gamer-Room-Kontos wurde gerade geändert, und deine anderen PCs wurden abgemeldet.\n\nWenn du das nicht warst, wähle schnell ein neues Passwort mit „Passwort vergessen“.',
    effaceSujet: 'Dein Gamer-Room-Konto wurde gelöscht',
    efface: 'Hallo,\n\ndein Gamer-Room-Konto und alles, was darin gespeichert war, wurde gerade gelöscht.\nGamer Room funktioniert auf deinem PC weiter, ohne Konto.'
  },
  it: {
    signature: '— Gamer Room\n(E-mail inviata automaticamente: non serve rispondere.)',
    code: 'Il tuo codice Gamer Room: {code}',
    inscription:
      'Ciao,\n\necco il codice per creare il tuo account Gamer Room: {code}\nFunziona per 10 minuti.\n\nSe non hai chiesto nulla, ignora questa e-mail: senza questo codice non viene creato nessun account.',
    dejaSujet: 'Hai già un account Gamer Room',
    deja:
      'Ciao,\n\nqualcuno (forse tu) ha provato a creare un account Gamer Room con questo indirizzo, ma ne ha già uno.\nPer entrare: «Accedi». Password persa: «Password dimenticata».\n\nSe non eri tu, ignora questa e-mail: il tuo account non cambia.',
    oubli:
      'Ciao,\n\necco il codice per scegliere una nuova password: {code}\nFunziona per 10 minuti.\n\nSe non hai chiesto nulla, ignora questa e-mail: la tua password non cambia.',
    changeSujet: 'La tua password di Gamer Room è cambiata',
    change:
      'Ciao,\n\nla password del tuo account Gamer Room è appena cambiata e gli altri PC sono stati scollegati.\n\nSe non eri tu, scegli subito una nuova password con «Password dimenticata».',
    effaceSujet: 'Il tuo account Gamer Room è stato eliminato',
    efface: 'Ciao,\n\nil tuo account Gamer Room e tutto ciò che conteneva sono appena stati eliminati.\nGamer Room continua a funzionare sul tuo PC, senza account.'
  },
  pt: {
    signature: '— Gamer Room\n(E-mail enviado automaticamente: não precisa responder.)',
    code: 'Seu código do Gamer Room: {code}',
    inscription:
      'Olá,\n\nAqui está o código para criar sua conta do Gamer Room: {code}\nEle vale por 10 minutos.\n\nSe você não pediu nada, ignore este e-mail: sem esse código, nenhuma conta é criada.',
    dejaSujet: 'Você já tem uma conta do Gamer Room',
    deja:
      'Olá,\n\nAlguém (talvez você) tentou criar uma conta do Gamer Room com este endereço, mas ele já tem uma.\nPara entrar: “Entrar”. Perdeu a senha: “Esqueci a senha”.\n\nSe não foi você, ignore este e-mail: sua conta não muda.',
    oubli:
      'Olá,\n\nAqui está o código para escolher uma nova senha: {code}\nEle vale por 10 minutos.\n\nSe você não pediu nada, ignore este e-mail: sua senha não muda.',
    changeSujet: 'Sua senha do Gamer Room mudou',
    change:
      'Olá,\n\nA senha da sua conta do Gamer Room acabou de mudar, e os outros PCs foram desconectados.\n\nSe não foi você, escolha logo uma nova senha com “Esqueci a senha”.',
    effaceSujet: 'Sua conta do Gamer Room foi apagada',
    efface: 'Olá,\n\nSua conta do Gamer Room e tudo o que ela guardava acabaram de ser apagados.\nO Gamer Room continua funcionando no seu PC, sem conta.'
  },
  nl: {
    signature: '— Gamer Room\n(Deze mail is automatisch verstuurd: antwoorden is niet nodig.)',
    code: 'Je Gamer Room-code: {code}',
    inscription:
      'Hallo,\n\nHier is je code om je Gamer Room-account te maken: {code}\nHij werkt 10 minuten.\n\nHeb je niets gevraagd? Negeer deze mail dan: zonder deze code wordt er geen account gemaakt.',
    dejaSujet: 'Je hebt al een Gamer Room-account',
    deja:
      'Hallo,\n\nIemand (misschien jij) wilde met dit adres een Gamer Room-account maken, maar er is er al een.\nZo kom je erin: ‘Inloggen’. Wachtwoord kwijt: ‘Wachtwoord vergeten’.\n\nWas jij dit niet? Negeer deze mail dan: je account verandert niet.',
    oubli:
      'Hallo,\n\nHier is je code om een nieuw wachtwoord te kiezen: {code}\nHij werkt 10 minuten.\n\nHeb je niets gevraagd? Negeer deze mail dan: je wachtwoord verandert niet.',
    changeSujet: 'Je Gamer Room-wachtwoord is gewijzigd',
    change:
      'Hallo,\n\nHet wachtwoord van je Gamer Room-account is net gewijzigd en je andere pc’s zijn uitgelogd.\n\nWas jij dit niet? Kies dan snel een nieuw wachtwoord met ‘Wachtwoord vergeten’.',
    effaceSujet: 'Je Gamer Room-account is verwijderd',
    efface: 'Hallo,\n\nJe Gamer Room-account en alles wat erin stond, is net verwijderd.\nGamer Room blijft op je pc werken, zonder account.'
  },
  pl: {
    signature: '— Gamer Room\n(Wiadomość wysłana automatycznie: nie trzeba na nią odpowiadać.)',
    code: 'Twój kod Gamer Room: {code}',
    inscription:
      'Cześć,\n\nOto kod do utworzenia konta Gamer Room: {code}\nDziała przez 10 minut.\n\nJeśli to nie Ty o niego prosisz, zignoruj tę wiadomość: bez tego kodu konto nie powstanie.',
    dejaSujet: 'Masz już konto Gamer Room',
    deja:
      'Cześć,\n\nKtoś (może Ty) próbował utworzyć konto Gamer Room z tym adresem, ale ten adres ma już konto.\nAby na nie wejść: „Zaloguj się”. Nie pamiętasz hasła: „Nie pamiętam hasła”.\n\nJeśli to nie Ty, zignoruj tę wiadomość: Twoje konto się nie zmienia.',
    oubli:
      'Cześć,\n\nOto kod do wybrania nowego hasła: {code}\nDziała przez 10 minut.\n\nJeśli to nie Ty o niego prosisz, zignoruj tę wiadomość: Twoje hasło się nie zmienia.',
    changeSujet: 'Twoje hasło do Gamer Room zostało zmienione',
    change:
      'Cześć,\n\nHasło do Twojego konta Gamer Room właśnie się zmieniło, a pozostałe komputery zostały wylogowane.\n\nJeśli to nie Ty, jak najszybciej wybierz nowe hasło przez „Nie pamiętam hasła”.',
    effaceSujet: 'Twoje konto Gamer Room zostało usunięte',
    efface: 'Cześć,\n\nTwoje konto Gamer Room i wszystko, co przechowywało, właśnie zostało usunięte.\nGamer Room nadal działa na Twoim komputerze, bez konta.'
  },
  tr: {
    signature: '— Gamer Room\n(Bu e-posta otomatik gönderildi: yanıtlamana gerek yok.)',
    code: 'Gamer Room kodun: {code}',
    inscription:
      'Merhaba,\n\nGamer Room hesabını oluşturmak için kodun: {code}\n10 dakika geçerli.\n\nBunu sen istemediysen bu e-postayı yok say: bu kod olmadan hesap oluşturulmaz.',
    dejaSujet: 'Zaten bir Gamer Room hesabın var',
    deja:
      'Merhaba,\n\nBiri (belki sen) bu adresle bir Gamer Room hesabı oluşturmak istedi, ama bu adresin zaten bir hesabı var.\nGirmek için: “Giriş yap”. Şifreni kaybettiysen: “Şifremi unuttum”.\n\nBu sen değilsen bu e-postayı yok say: hesabın değişmez.',
    oubli:
      'Merhaba,\n\nYeni bir şifre seçmek için kodun: {code}\n10 dakika geçerli.\n\nBunu sen istemediysen bu e-postayı yok say: şifren değişmez.',
    changeSujet: 'Gamer Room şifren değişti',
    change:
      'Merhaba,\n\nGamer Room hesabının şifresi az önce değişti ve diğer bilgisayarlardaki oturumlar kapatıldı.\n\nBu sen değilsen “Şifremi unuttum” ile hemen yeni bir şifre seç.',
    effaceSujet: 'Gamer Room hesabın silindi',
    efface: 'Merhaba,\n\nGamer Room hesabın ve içinde saklanan her şey az önce silindi.\nGamer Room bilgisayarında hesap olmadan çalışmaya devam eder.'
  },
  ru: {
    signature: '— Gamer Room\n(Письмо отправлено автоматически: отвечать на него не нужно.)',
    code: 'Твой код Gamer Room: {code}',
    inscription:
      'Привет!\n\nВот код для создания аккаунта Gamer Room: {code}\nОн действует 10 минут.\n\nЕсли это не твой запрос, просто не обращай внимания на письмо: без этого кода аккаунт не создаётся.',
    dejaSujet: 'У тебя уже есть аккаунт Gamer Room',
    deja:
      'Привет!\n\nКто-то (возможно, ты) хотел создать аккаунт Gamer Room с этим адресом, но он уже есть.\nЧтобы войти: «Войти». Забытый пароль: «Забыли пароль».\n\nЕсли это не ты, не обращай внимания на письмо: с твоим аккаунтом ничего не происходит.',
    oubli:
      'Привет!\n\nВот код, чтобы выбрать новый пароль: {code}\nОн действует 10 минут.\n\nЕсли это не твой запрос, не обращай внимания на письмо: пароль не меняется.',
    changeSujet: 'Пароль Gamer Room изменён',
    change:
      'Привет!\n\nПароль твоего аккаунта Gamer Room только что изменился, а на других компьютерах выполнен выход.\n\nЕсли это не ты, скорее выбери новый пароль через «Забыли пароль».',
    effaceSujet: 'Твой аккаунт Gamer Room удалён',
    efface: 'Привет!\n\nТвой аккаунт Gamer Room и всё, что в нём хранилось, только что удалены.\nGamer Room продолжает работать на твоём компьютере без аккаунта.'
  },
  ja: {
    signature: '— Gamer Room\n（このメールは自動送信です。返信は不要です。）',
    code: 'Gamer Room の確認コード：{code}',
    inscription:
      'こんにちは。\n\nGamer Room のアカウントを作成するためのコードです：{code}\n有効期限は 10 分です。\n\n心当たりがない場合は、このメールを無視してください。このコードがなければアカウントは作成されません。',
    dejaSujet: 'Gamer Room のアカウントはすでにあります',
    deja:
      'こんにちは。\n\nこのアドレスで Gamer Room のアカウントを作成しようとした人がいます（ご自身かもしれません）。しかし、このアドレスにはすでにアカウントがあります。\n入るには「サインイン」、パスワードを忘れた場合は「パスワードを忘れた」を選んでください。\n\n心当たりがない場合は、このメールを無視してください。アカウントは変わりません。',
    oubli:
      'こんにちは。\n\n新しいパスワードを設定するためのコードです：{code}\n有効期限は 10 分です。\n\n心当たりがない場合は、このメールを無視してください。パスワードは変わりません。',
    changeSujet: 'Gamer Room のパスワードが変更されました',
    change:
      'こんにちは。\n\nGamer Room アカウントのパスワードが変更され、ほかの PC はサインアウトされました。\n\n心当たりがない場合は、「パスワードを忘れた」からすぐに新しいパスワードを設定してください。',
    effaceSujet: 'Gamer Room のアカウントが削除されました',
    efface: 'こんにちは。\n\nGamer Room のアカウントと保存されていた内容は、すべて削除されました。\nGamer Room はアカウントなしで、これまでどおりこの PC で使えます。'
  },
  zh: {
    signature: '— Gamer Room\n（此邮件由系统自动发送，无需回复。）',
    code: '你的 Gamer Room 验证码：{code}',
    inscription:
      '你好！\n\n这是用来创建 Gamer Room 账号的验证码：{code}\n10 分钟内有效。\n\n如果不是你本人操作，请忽略此邮件：没有这个验证码就不会创建账号。',
    dejaSujet: '你已经有 Gamer Room 账号了',
    deja:
      '你好！\n\n有人（也许就是你）想用这个邮箱创建 Gamer Room 账号，但它已经有账号了。\n要登录，请选择“登录”；忘了密码，请选择“忘记密码”。\n\n如果不是你本人操作，请忽略此邮件：你的账号不会有任何变化。',
    oubli:
      '你好！\n\n这是用来设置新密码的验证码：{code}\n10 分钟内有效。\n\n如果不是你本人操作，请忽略此邮件：你的密码不会改变。',
    changeSujet: '你的 Gamer Room 密码已更改',
    change: '你好！\n\n你的 Gamer Room 账号密码刚刚被更改，其他电脑已退出登录。\n\n如果不是你本人操作，请尽快通过“忘记密码”设置新密码。',
    effaceSujet: '你的 Gamer Room 账号已删除',
    efface: '你好！\n\n你的 Gamer Room 账号及其保存的所有内容刚刚已被删除。\nGamer Room 仍可在你的电脑上继续使用，无需账号。'
  }
}

/** La langue annoncée par l'appli (« de », « pt-BR,pt;q=0.9 »…), ou le français. */
export function langueDe(request) {
  const premiere = (request.headers.get('Accept-Language') ?? '').slice(0, 40).toLowerCase().match(/^[a-z]{2}/)?.[0]
  return premiere && Object.hasOwn(TEXTES, premiere) ? premiere : 'fr'
}

/** Les textes des mails dans cette langue. */
export const textesDe = (langue) => TEXTES[langue] ?? TEXTES.fr
