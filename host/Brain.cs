// Canlının aklı ve fiziği: durum makinesi, yerçekimi, zeminler. Windows'a bağlı değildir (testler Mono ile de çalışır).
// Konum, o anki animasyonun anchor noktasıdır (fiziksel piksel): yerde ayaklar, tutulurken ense (imleç).

using System;
using System.Collections.Generic;

class AnimInfo
{
    public int Row, Frames, Fps;
    public bool Loop;
    public double Speed;                                // hareket ederken mantıksal px/sn
    public double AnchorX = 48, AnchorY = 88;           // hücrede konumun denk geldiği nokta (varsayılan: ayaklar)
    public double HitX = 48, HitY = 88;                 // ekrana dokunan animasyonda pençenin değdiği nokta
    public double Length { get { return (double)Frames / Fps; } }
}

// Üstünde yürünebilen yatay kenar: bir pencerenin görünen üst kenarı. Id pencereyi tanır (0 = görev çubuğu)
class Ledge
{
    public double X1, X2, Y, Anchor;
    public long Id;
    public Ledge(long id, double x1, double x2, double y) : this(id, x1, x2, y, x1) { }
    public Ledge(long id, double x1, double x2, double y, double anchor) { Id = id; X1 = x1; X2 = x2; Y = y; Anchor = anchor; }
}

// Çalışma alanı: alt kenar görev çubuğunun üstü (zemin), yanlar ve üst kenar sınır; Ledges pencere üstleri
class World
{
    public double Left, Right, Top, Floor;
    public double Clock = double.NaN;                   // görev çubuğundaki saatin x'i (bilinmiyorsa NaN)
    public double AvoidX1 = double.NaN, AvoidX2;        // kullanıcının çalıştığı pencerenin kedinin boyuna değen yatay aralığı (yoksa NaN)
    public List<Ledge> Ledges = new List<Ledge>();
    public World(double left, double top, double right, double floor) { Left = left; Top = top; Right = right; Floor = floor; }
}

enum PetState { Stand, Walk, Run, Sit, Groom, Stretch, Sleep, Purr, Watch, Peek, Pounce, Knead, Yawn, TailChase, Scratch, Tap, Sniff, Hiss, Loaf, Itch, Shake, Roll, SlowBlink, Welcome, Drink, Trail, Dig,
    Knock, Dangle, HeadBump, Belly, Kick, BoxIn, Box, Carry, Gift, Swat,   // yalnız çizimi olan canlıda (kedi): Has ile denetlenir
    Held, Fall, Jump, Land }

class Pet
{
    public const double Gravity = 2600;                 // mantıksal px/sn²
    double FeetX = 48, FeetY = 88;
    public Dictionary<string, AnimInfo> Anims;
    readonly Random rnd;

    public double X, Y, Vx, Vy;
    public int Dir = 1;                                 // 1 sağa bakar, -1 sola
    public PetState State = PetState.Fall;
    public double T, Dur;                               // durumdaki süre, planlanan süre (sn)
    public double Scale = 1;                            // fiziksel px / mantıksal px
    public double Activity = 2;                         // 1.3 sakin, 2 normal, 3.2 yaramaz
    public bool Drowsy;                                 // gece ya da kullanıcı uzun süredir boşta: daha çok uyur
    public bool CanUseWindows = true;
    public bool CanInteract = true;                     // ekranla oynar: cama çizik atar, cama vurur, camı buğular
    public bool Polite = true;                          // yazarken çalışılan pencerenin önünden çekilir
    public bool UserActive = true;                      // son 3 sn içinde kullanıcı klavye/fare kullanmış mı
    public Action<string, double, double> Mark;         // ekrana iz: "scratch", "paw", "fog" ya da "flower" (hediye), konum (fiziksel px)
    public bool Flakes;                                 // ekranda kar, yaprak ya da tohum yağıyor (Aura): kedi yakalamaya çalışır
    public const double Home = 0.7;                     // görev çubuğunda çoğunlukla sağdaki %30'da (tepsi simgelerinin yanı) dolaşır
    public double Angle, AngVel;                        // tutulurken sallanma (radyan, saat yönü +) ve açısal hız
    public double Limb;                                 // tutulurken bacak ve kuyruğun gövdeye göre sapması (radyan, saat yönü +)
    double limbW, limbV;                                // bacakların dünyaya göre açısı ve hızı (yay-sönüm)
    public long On;                                     // üstünde durduğu kenar (0 = görev çubuğu)
    double onX1;                                        // o kenarın son görülen sol ucu: pencere taşınınca kedi de taşınır
    double holdVx, holdVy, lastHx, lastHy;
    double comX, comY, comPx, comPy, handX, handY;      // sarkaç: kütle merkezinin şimdiki ve önceki konumu, son adımdaki el
    bool forcedSleep;
    bool waiting;                                       // hatırlatma balonu açık: oturup bekler
    World world;
    double goal = double.NaN;                           // yürüyüşün hedef x'i (NaN: serbest dolaşma)
    PetState then;                                      // hedefe varınca başlanacak durum
    bool chase;                                         // hedef imleçle birlikte kayar
    double pounceX;                                     // pusudan sonra sıçranacak x
    bool pounceUp;                                      // pusu havadaki imlece: sıçrayıp patiyle yakalamaya çalışır
    int spinDir;                                        // kuyruk kovalarken başlangıç yönü
    int marked;                                         // bu harekette bırakılan iz sayısı
    int shakeSign, shakes;                              // tutulurken sarsılma: elin yön değiştirme sayısı
    double sinceShake;
    bool shaken;                                        // sarsıldı: inince tıslar ya da silkinir
    bool wasHeld;                                       // tutulup bırakıldı: inince silkinir
    bool sideSleep;                                     // bu uyku yan yatarak
    bool greet;                                         // uyandıktan sonra kullanıcıyı karşılar
    bool drinkWait;                                     // hatırlatma beklerken su içer
    double hush;                                        // kullanıcı yazıyor ya da yanına tıkladı: kalan sessizlik süresi (sn)
    bool retreating, holding, narrowed;                 // pencerenin önünden koşuyor, köşede bekliyor, yürüyeceği aralık daraltıldı
    double curX, curY, curDx, curSpeed, lastCurX = double.NaN, lastCurY, cursorCool;   // imleç ve tepki bekleme süresi
    double petCool, petSince, hoverTime, dodgeCool;
    int petDir, petSwipes;
    bool bellyUp;                                       // bu yuvarlanmada sırtüstü kalır (göbek tuzağı)

    public Pet(Dictionary<string, AnimInfo> anims, int seed)
    {
        Anims = anims;
        rnd = new Random(seed);
    }

    // Canlı türü değişince yeni türün animasyonları yüklenir; bu türde olmayan özel durumlar (ör. kutu) temizce sonlandırılır
    public void SetAnims(Dictionary<string, AnimInfo> anims, double feetX = 48, double feetY = 88)
    {
        Anims = anims;
        FeetX = feetX; FeetY = feetY;
        if (!Anims.ContainsKey(Anim)) { bellyUp = false; sideSleep = false; Enter(PetState.Stand, 2); }
        if (!double.IsNaN(goal) && !Has(then)) then = PetState.Stand;
    }

    public string Anim { get { return State == PetState.Fall && Vy < 0 ? "jump" : State == PetState.Sleep && sideSleep ? "sleepside" : State.ToString().ToLowerInvariant(); } }

    public int Frame
    {
        get
        {
            AnimInfo a = Anims[Anim];
            if (State == PetState.Held)                 // kareler sapmaya göre dizili: ortadaki dik sarkar
            {
                int m = a.Frames / 2;
                return m + (int)Math.Round(Math.Max(-1, Math.Min(1, Limb * Dir / LimbMax)) * m);
            }
            int n = (int)(T * a.Fps);
            return a.Loop ? n % a.Frames : Math.Min(n, a.Frames - 1);
        }
    }

    double S { get { return Scale; } }
    double HalfWidth { get { return 34 * S; } }        // kabaca gövdenin yarı eni
    public bool OnGround { get { return State < PetState.Held || State == PetState.Land; } }

    void Enter(PetState s, double dur)
    {
        if (s == PetState.Sleep && State != PetState.Sleep) sideSleep = rnd.NextDouble() < 0.4;
        State = s; T = 0; Dur = dur; goal = double.NaN; chase = false;
    }
    double Range(double a, double b) { return a + rnd.NextDouble() * (b - a); }
    // Bu canlının o davranışın çizimi var mı (yeni davranışlar yalnız kedide)
    bool Has(PetState s) { return Anims.ContainsKey(s.ToString().ToLowerInvariant()); }

    // Konumu bir animasyonun anchor noktasından ötekine taşır (ör. enseden ayaklara)
    void Reanchor(string from, string to)
    {
        AnimInfo a = Anims[from], b = Anims[to];
        X += (b.AnchorX - a.AnchorX) * S * Dir;
        Y += (b.AnchorY - a.AnchorY) * S;
    }

    // Kenar listesinde x'i (pencere kayması sonrası) taşıyan kenar
    static Ledge Find(World w, long id, double x, double oldAnchor)
    {
        foreach (Ledge l in w.Ledges)
        {
            if (l.Id != id) continue;
            double nx = x + (l.Anchor - oldAnchor);
            if (nx >= l.X1 && nx <= l.X2) return l;
        }
        return null;
    }

    // Sıradaki davranış: ağırlıklı rastgele seçim
    void Next()
    {
        double sleepW = Drowsy ? 3 : 0.6, act = Activity, jumpW = CanUseWindows && JumpTarget() != null ? 12 * act : 0;
        var w = new List<KeyValuePair<PetState, double>>();
        Action<PetState, double> add = delegate(PetState s, double v) { if (v > 0 && Has(s)) w.Add(new KeyValuePair<PetState, double>(s, v)); };
        switch (State)
        {
            case PetState.Sit:
            case PetState.Knead:
            case PetState.Yawn:
                add(PetState.Groom, 18); add(PetState.Sleep, 14 * sleepW); add(PetState.Stand, 25); add(PetState.Walk, 30 * act);
                if (State != PetState.Knead) add(PetState.Knead, Drowsy ? 16 : 8);
                if (State != PetState.Yawn) add(PetState.Yawn, Drowsy ? 14 : 5);
                add(PetState.Loaf, Drowsy ? 10 : 4); add(PetState.Itch, 2 * act);
                if (CanInteract) { add(PetState.Scratch, 1.5 * act); add(PetState.Tap, 1.2 * act); add(PetState.Sniff, 1.2); }
                add(PetState.Belly, 1.5 * act); add(PetState.BoxIn, 0.8 * act);
                if (On != 0) add(PetState.Dangle, Drowsy ? 8 : 3);   // pencerenin üstünde uzanıp patisini sarkıtır
                if (Flakes) add(PetState.Swat, 14 * act);
                break;
            case PetState.Loaf:
                add(PetState.Sleep, 25 * sleepW); add(PetState.Sit, 30); add(PetState.Stand, 20); add(PetState.Yawn, 12); add(PetState.Groom, 6);
                if (On != 0) add(PetState.Dangle, 12);
                break;
            case PetState.Sleep:
                add(PetState.Stretch, 50); add(PetState.Yawn, 35); add(PetState.Sit, 15);
                break;
            case PetState.Watch:
                add(PetState.Sit, 40); add(PetState.Stand, 20); add(PetState.Groom, 10); add(PetState.Walk, 25 * act);
                break;
            case PetState.Groom:
                add(PetState.Sit, 50); add(PetState.Stand, 25); add(PetState.Walk, 25 * act);
                break;
            case PetState.Walk:
            case PetState.Run:
                add(PetState.Stand, 30); add(PetState.Sit, 30); add(PetState.Walk, 18 * act); add(PetState.Run, 4 * act * act); add(PetState.Jump, jumpW);
                break;
            default:
                add(PetState.Walk, 40 * act); add(PetState.Sit, 25); add(PetState.Groom, 8); add(PetState.Stretch, 6);
                add(PetState.Run, 5 * act * act); add(PetState.Stand, 10); add(PetState.Jump, jumpW);
                add(PetState.Pounce, 3 * act); add(PetState.TailChase, 2 * (act - 1) * (act - 1));   // hayali avına pusu, yaramazsa kuyruk kovalama
                if (On == 0) add(PetState.Trail, 1.5 * act);   // iz sürer, sonra eşelenir
                if (CanInteract) { add(PetState.Scratch, act); add(PetState.Tap, 0.8 * act); add(PetState.Sniff, 0.6); }
                add(PetState.BoxIn, 0.8 * act);
                if (Flakes) add(PetState.Swat, 16 * act);   // yağan karı (yaprağı) patiyle yakalamaya çalışır
                break;
        }
        double sum = 0;
        foreach (var kv in w) sum += kv.Value;
        double r = rnd.NextDouble() * sum;
        PetState pick = w[w.Count - 1].Key;
        foreach (var kv in w) { r -= kv.Value; if (r < 0) { pick = kv.Key; break; } }
        Start(pick);
    }

    void Start(PetState s)
    {
        switch (s)
        {
            case PetState.Walk:
            case PetState.Run:
                Dir = rnd.NextDouble() < 0.5 ? 1 : -1;
                if (world != null && On == 0)
                {
                    // görev çubuğunda bir hedefe gider: çoğunlukla sağdaki %30'a, ara sıra herhangi bir yere
                    double span = world.Right - world.Left, a = world.Left + HalfWidth, b = world.Right - HalfWidth;
                    double home = world.Left + Home * span;
                    double x = rnd.NextDouble() < (X < home ? 0.85 : 0.8) ? Range(home, b) : Range(a, b);
                    x = Math.Max(a, Math.Min(b, x));
                    // ara sıra saatin üstüne gider, aşağı saate bakar, sonra orada oturur
                    if (!double.IsNaN(world.Clock) && s == PetState.Walk && rnd.NextDouble() < 0.12)
                    {
                        int d = world.Clock > X ? 1 : -1;
                        double cx = Math.Max(a, Math.Min(b, world.Clock - d * 14 * S));
                        if (Math.Abs(cx - X) > 30 * S) { GoTo(cx, false, PetState.Peek); break; }
                    }
                    if (Math.Abs(x - X) > 30 * S)
                    {
                        GoTo(x, s == PetState.Run, rnd.NextDouble() < 0.5 ? PetState.Sit : PetState.Stand);
                        if (s == PetState.Run) Dur = Range(1, 2.5);
                        break;
                    }
                }
                Enter(s, s == PetState.Run ? Range(1, 2.5) : Range(3, 9));
                break;
            case PetState.Sit: Enter(s, Range(5, 15) / Activity); break;
            case PetState.Groom: Enter(s, Range(3, 6) / Math.Sqrt(Activity)); break;
            case PetState.Sleep:
                // yerdeyse çoğunlukla önce yakın köşeye yürür, orada kıvrılır
                if (world != null && On == 0)
                {
                    double corner = X - world.Left < world.Right - X ? world.Left + HalfWidth + 4 * S : world.Right - HalfWidth - 4 * S;
                    if (Math.Abs(X - corner) > 8 * S && rnd.NextDouble() < 0.6) { GoTo(corner, false, PetState.Sleep); break; }
                }
                Enter(s, Range(30, 120) * (Drowsy ? 2 : 1) / Activity);
                break;
            case PetState.Watch: Enter(s, Range(2, 5)); break;
            case PetState.Stretch: Enter(s, Anims["stretch"].Length); break;
            case PetState.Yawn: Enter(s, Anims["yawn"].Length); break;
            case PetState.Pounce: Enter(s, Anims["pounce"].Length); pounceX = X + Dir * Range(90, 170) * S; pounceUp = false; break;
            case PetState.Peek: Enter(s, Range(2, 4)); break;
            case PetState.TailChase: spinDir = Dir; Enter(s, Range(1.5, 3.5)); break;
            case PetState.Scratch:
            case PetState.Tap:
            case PetState.Sniff:
                marked = 0; Enter(s, Anims[s.ToString().ToLowerInvariant()].Length); break;
            case PetState.Hiss:
                if (!double.IsNaN(lastCurX) && Math.Abs(curX - X) > 4 * S) Dir = curX > X ? 1 : -1;   // kendisini sarsana (imlece) döner
                Enter(s, Anims["hiss"].Length);
                break;
            case PetState.Knead: Enter(s, Range(3, 7)); break;
            case PetState.Loaf: Enter(s, Range(15, 40) / Math.Sqrt(Activity)); break;
            case PetState.Trail: Dir = rnd.NextDouble() < 0.5 ? 1 : -1; Enter(s, Range(3, 6)); break;
            case PetState.Itch:
            case PetState.Shake:
            case PetState.Roll:
            case PetState.SlowBlink:
            case PetState.Welcome:
            case PetState.Dig:
            case PetState.Knock:
            case PetState.HeadBump:
            case PetState.Kick:
            case PetState.BoxIn:
                Enter(s, Anims[s.ToString().ToLowerInvariant()].Length); break;
            case PetState.Gift:
                if (!double.IsNaN(lastCurX) && Math.Abs(curX - X) > 4 * S) Dir = curX > X ? 1 : -1;   // çiçeği imlecin yanına bırakır
                Enter(s, Anims["gift"].Length); break;
            case PetState.Belly: bellyUp = true; Enter(PetState.Roll, Anims["roll"].Length); break;   // önce yuvarlanır, sırtüstü kalır
            case PetState.Dangle: Enter(s, Range(10, 30) / Math.Sqrt(Activity)); break;
            case PetState.Box: Enter(s, Range(8, 25) / Math.Sqrt(Activity)); break;
            case PetState.Swat: Enter(s, Range(2, 5)); break;
            case PetState.Jump:
                Ledge l = JumpTarget();
                if (l == null) { Enter(PetState.Stand, 1); break; }
                Leap(Math.Max(l.X1 + HalfWidth, Math.Min(l.X2 - HalfWidth, X + Range(-150, 150) * S)), l.Y);
                break;
            default: Enter(PetState.Stand, Range(2, 5) / Activity); break;
        }
    }

    // Erişilebilen, üstünde yer olan rastgele bir pencere kenarı (yukarıda ya da aşağıda)
    Ledge JumpTarget()
    {
        if (world == null) return null;
        var near = new List<Ledge>();
        foreach (Ledge l in world.Ledges)
        {
            if (l.Id == On || l.X2 - l.X1 < HalfWidth * 3) continue;
            double dy = l.Y - Y, dx = Math.Max(0, Math.Max(l.X1 + HalfWidth - X, X - (l.X2 - HalfWidth)));
            if (dy > -420 * S && dy < -50 * S && dx < 320 * S) near.Add(l);
        }
        return near.Count == 0 ? null : near[rnd.Next(near.Count)];
    }

    // Hedefe varan atış: tepe noktası ikisinin üstünde 40 px
    void Leap(double tx, double ty)
    {
        double g = Gravity * S, apex = Math.Min(Y, ty) - 40 * S;
        Vy = -Math.Sqrt(2 * g * (Y - apex));
        double t = -Vy / g + Math.Sqrt(2 * (ty - apex) / g);
        Vx = (tx - X) / t;
        Dir = Vx >= 0 ? 1 : -1;
        On = -1;
        Enter(PetState.Fall, 0);
    }

    public void Update(double dt, World w)
    {
        if (dt > 0.1) dt = 0.1;                         // uyku / takılma sonrası sıçrama olmasın
        T += dt;
        world = w;
        double hw = HalfWidth;
        switch (State)
        {
            case PetState.Held: Swing(dt); return;
            case PetState.Fall: Fly(dt, w); return;
        }
        // yerde: görev çubuğu ya da pencere kenarı
        double x1 = w.Left + hw, x2 = w.Right - hw, y = w.Floor;
        if (On != 0)
        {
            Ledge l = Find(w, On, X, onX1);
            if (l == null || !CanUseWindows) { Drop(); return; }   // pencere kapandı, küçüldü ya da örtüldü
            X += l.Anchor - onX1; onX1 = l.Anchor;      // pencere sürüklenirse kedi de gider
            y = l.Y; x1 = Math.Max(x1, l.X1); x2 = Math.Min(x2, l.X2);
        }
        if (Y < y - 2 && On == 0) { Drop(); return; }   // görev çubuğu alçaldı
        Y = y;
        hush = Math.Max(0, hush - dt);
        bool still = On == 0 && Retreat(w, ref x1, ref x2);
        if (On == 0) X = Math.Max(x1, Math.Min(x2, X));
        if (still) return;
        if (waiting)
        {
            PetState wait = drinkWait ? PetState.Drink : PetState.Sit;
            if (State != wait && State != PetState.Land) Enter(wait, double.MaxValue);
            if (State == wait) return;
        }

        InteractCursor(dt, w, x1, x2);
        React(dt);
        if (State == PetState.Walk || State == PetState.Run || State == PetState.Trail || State == PetState.Carry)
        {
            if (!double.IsNaN(goal))
            {
                if (chase) goal = Math.Max(x1, Math.Min(x2, curX));
                else if (narrowed) goal = Math.Max(x1, Math.Min(x2, goal));
                if (Math.Abs(goal - X) > 1) Dir = goal > X ? 1 : -1;
            }
            X += Dir * Anims[Anim].Speed * S * dt;
            if (!double.IsNaN(goal) && (Dir > 0 ? X >= goal : X <= goal)) { X = goal; Start(then); return; }
            if (On != 0 && (X < x1 || X > x2))
            {
                X = Math.Max(x1, Math.Min(x2, X));
                double r = rnd.NextDouble();
                if (r < 0.15 && Has(PetState.Knock)) Start(PetState.Knock);   // kenardaki eşyayı sana bakarak aşağı iter
                else if (r < 0.4) Enter(PetState.Peek, Range(2, 4));   // kenardan aşağı bakar
                else if (r < 0.75) Dir = -Dir;          // döner
                else { Drop(); return; }                // ya da aşağı atlar
            }
            else if (X <= x1 || X >= x2)
            {
                X = Math.Max(x1, Math.Min(x2, X));
                Dir = -Dir;
            }
        }
        if (State == PetState.Sleep && forcedSleep) return;
        // kuyruk kovalarken yarım turda bir yön değişir: yandan bakınca dönüyormuş gibi
        if (State == PetState.TailChase) Dir = ((int)(T / 0.33)) % 2 == 0 ? spinDir : -spinDir;
        TouchScreen();
        if (State == PetState.Roll && bellyUp && T >= Anims["roll"].Length * 0.3) { bellyUp = false; Enter(PetState.Belly, Range(4, 10)); return; }
        bool oneShot = State == PetState.Stretch || State == PetState.Purr || State == PetState.Land || State == PetState.Yawn || State == PetState.Pounce
            || State == PetState.Scratch || State == PetState.Tap || State == PetState.Sniff || State == PetState.Hiss
            || State == PetState.Itch || State == PetState.Shake || State == PetState.Roll || State == PetState.SlowBlink || State == PetState.Welcome || State == PetState.Dig
            || State == PetState.Knock || State == PetState.HeadBump || State == PetState.Kick || State == PetState.BoxIn || State == PetState.Gift;
        if (oneShot ? T >= Anims[Anim].Length : T >= Dur)
        {
            if (State == PetState.Peek && On == 0) Enter(PetState.Sit, Range(10, 25) / Math.Sqrt(Activity));   // saatin üstünde oturur
            else if (State == PetState.Peek) { if (rnd.NextDouble() < 0.5) Drop(); else { Dir = -Dir; Enter(PetState.Walk, Range(3, 9)); } }
            else if (State == PetState.Pounce && pounceUp)  // havadaki imlece sıçrar; imleç uzaklaştıysa vazgeçer
            {
                if (!LeapAtCursor()) Start(PetState.Stand);
            }
            else if (State == PetState.Pounce)              // av üstüne sıçrar (pencere kenarındaysa kenarın üstünde kalır)
            {
                double tx = Math.Max(x1 + hw * 0.5, Math.Min(x2 - hw * 0.5, pounceX));
                if (Math.Abs(tx - X) < 20 * S) Start(PetState.Stand); else Leap(tx, Y);
            }
            else if (State == PetState.TailChase) { Dir = spinDir; Start(PetState.Sit); }   // başı dönmüş, oturur
            else if (State == PetState.Purr || State == PetState.Scratch || State == PetState.Tap || State == PetState.Sniff || State == PetState.Itch
                || State == PetState.Roll || State == PetState.SlowBlink || State == PetState.Welcome || State == PetState.Drink) Start(PetState.Sit);
            else if (State == PetState.Stretch && greet) { greet = false; Start(PetState.Welcome); }   // uyanıp karşılamaya gelir
            else if (State == PetState.Trail) Start(PetState.Dig);   // izin sonunda eşelenir
            else if (State == PetState.Dig && Has(PetState.Carry) && !double.IsNaN(lastCurX) && rnd.NextDouble() < 0.4) Bring(x1, x2);   // bir çiçek buldu
            else if (State == PetState.Belly || State == PetState.Kick) { Enter(PetState.Roll, 0); T = Anims["roll"].Length * 0.72; }   // dönüp kalkar
            else if (State == PetState.BoxIn) Start(PetState.Box);
            else if (State == PetState.Gift)
            {
                AnimInfo g = Anims["gift"];
                if (Mark != null) Mark("flower", X + Dir * (g.HitX - FeetX) * S, Y + (g.HitY - FeetY) * S);   // çiçek ekranda kalır
                Start(PetState.Sit);
            }
            else if (State == PetState.Knock || State == PetState.HeadBump || State == PetState.Swat) Start(PetState.Sit);
            else if (State == PetState.Dangle) Start(PetState.Loaf);
            else if (State == PetState.Box) Start(PetState.Stand);
            else if (State == PetState.Shake || State == PetState.Dig) Start(PetState.Stand);
            else if (State == PetState.Hiss) { Dir = -Dir; Enter(PetState.Run, Range(1, 2)); }   // sonra kaçar
            else if (State == PetState.Land && wasHeld)   // tutulup bırakıldı: sarsıldıysa çoğunlukla tıslar, yoksa silkinir
            {
                bool hiss = shaken && rnd.NextDouble() < 0.6;
                wasHeld = shaken = false;
                if (hiss) Start(PetState.Hiss); else if (rnd.NextDouble() < 0.7) Start(PetState.Shake); else Start(PetState.Stand);
            }
            else if (State == PetState.Land) Start(PetState.Stand);
            else Next();
        }
    }

    // Yazarken çalışılan pencerenin önünden çekilir: önünde değilse o pencerenin içine girmez; önündeyse en yakın boş yere
    // (boş yer yoksa en yakın köşeye) koşar. Köşede pencerenin önünde kalıyorsa yazma bitene dek hareketsiz oturur. true: oturup bekliyor
    bool Retreat(World w, ref double x1, ref double x2)
    {
        narrowed = false;
        if (retreating && State != PetState.Run) retreating = false;
        double hw = HalfWidth;
        if (!Polite || hush <= 0 || double.IsNaN(w.AvoidX1) || waiting || forcedSleep)
        {
            if (holding) { holding = false; if (State == PetState.Sit && Dur == double.MaxValue) Dur = T + Range(1, 3); }
            return false;
        }
        if (!(X + hw > w.AvoidX1 + 1 && X - hw < w.AvoidX2 - 1))
        {
            if (X < w.AvoidX1) x2 = Math.Min(x2, w.AvoidX1 - hw); else x1 = Math.Max(x1, w.AvoidX2 + hw);
            narrowed = true;
            if (holding) { holding = false; if (State == PetState.Sit && Dur == double.MaxValue) Dur = T + Range(1, 3); }
            return false;
        }
        double l = w.AvoidX1 - hw - 2 * S, r = w.AvoidX2 + hw + 2 * S, spot;
        bool lok = l >= w.Left + hw, rok = r <= w.Right - hw;
        if (lok && (!rok || X - l <= r - X)) spot = l;
        else if (rok) spot = r;
        else spot = X - w.Left < w.Right - X ? w.Left + hw + 4 * S : w.Right - hw - 4 * S;
        if (Math.Abs(spot - X) > 3 * S)
        {
            holding = false;
            if (!retreating || Math.Abs(goal - spot) > 3 * S) { GoTo(spot, true, PetState.Sit); Dur = 30; retreating = true; }
            return false;
        }
        if (State == PetState.Sit) { holding = true; return true; }
        if (State == PetState.Purr || State == PetState.Roll || State == PetState.Hiss || State == PetState.Land || retreating) return false;
        holding = true; Enter(PetState.Sit, double.MaxValue);
        return true;
    }

    // Ekrana dokunan hareketler: animasyonun belli anlarında ekrana iz bırakır (pençe ya da burun hit noktasında)
    // Çizik: tek iz; cama vurma: üç vuruş, her birinde biraz kayan pati izi; buğulama: burnun önünde buğu
    static readonly double[] TapAt = { 0.28, 0.48, 0.68 }, TapDx = { -7, 2, 8 }, TapDy = { 3, -5, 2 };
    void TouchScreen()
    {
        if (State != PetState.Scratch && State != PetState.Tap && State != PetState.Sniff) return;
        AnimInfo a = Anims[Anim];
        double at = State == PetState.Scratch ? 0.5 : State == PetState.Sniff ? 0.45 : marked < 3 ? TapAt[marked] : 2;
        if (marked >= (State == PetState.Tap ? 3 : 1) || T < a.Length * at) return;
        double dx = State == PetState.Tap ? TapDx[marked] : 0, dy = State == PetState.Tap ? TapDy[marked] : 0;
        marked++;
        string kind = State == PetState.Scratch ? "scratch" : State == PetState.Tap ? "paw" : "fog";
        if (Mark != null) Mark(kind, X + Dir * (a.HitX + dx - FeetX) * S, Y + (a.HitY + dy - FeetY) * S);
    }

    // Havadaki imlece sıçrayış: ön patiler (ayakların ≈34 px üstü, 30 px önü) imlecin olduğu yerde tepe noktasına varır.
    // Kedi kendi boyunun ≈5 katına sıçrar: ayaklar en çok 300 px yükselir. İmleç erişilemezse false
    bool LeapAtCursor()
    {
        if (double.IsNaN(lastCurX)) return false;
        double dx = curX - X, rise = Y - (curY + 34 * S);
        if (rise < 40 * S || rise > 300 * S || Math.Abs(dx) > 260 * S) return false;
        Dir = dx >= 0 ? 1 : -1;
        double g = Gravity * S;
        Vy = -Math.Sqrt(2 * g * rise) - g / 60;            // kare adımlı tümlev tepeyi yarım adım alçaltır (30 fps)
        Vx = Math.Max(-900 * S, Math.Min(900 * S, (dx - Dir * 30 * S) / (-Vy / g)));
        On = -1;
        Enter(PetState.Fall, 0);
        return true;
    }

    // Ağzında çiçekle imlecin yanına yürür, varınca bırakır
    void Bring(double x1, double x2)
    {
        int side = curX > X ? 1 : -1;
        double tx = Math.Max(x1, Math.Min(x2, curX - side * 40 * S));
        if (Math.Abs(tx - X) < 30 * S) { Start(PetState.Gift); return; }
        Enter(PetState.Carry, 30);
        goal = tx; then = PetState.Gift;
        Dir = tx > X ? 1 : -1;
    }

    // Bir x'e yürür ya da koşar, varınca verilen duruma geçer
    void GoTo(double x, bool run, PetState next)
    {
        Enter(run ? PetState.Run : PetState.Walk, run ? 3 : 30);
        goal = x; then = next;
        Dir = x > X ? 1 : -1;
    }

    // İmlece tepki: yakında durursa döner ve bakar; zemin hizasında hızla geçerse (hareketliliğe göre) kovalar
    void React(double dt)
    {
        cursorCool -= dt;
        if (double.IsNaN(lastCurX) || (cursorCool > 0 && State != PetState.Watch) || chase || forcedSleep || retreating) return;   // bakarken izlemeyi sürdürür
        if (State == PetState.Sleep || State == PetState.Stretch || State == PetState.Purr || State == PetState.Land || State == PetState.Peek
            || State == PetState.Pounce || State == PetState.Yawn || State == PetState.TailChase || State == PetState.Scratch
            || State == PetState.Tap || State == PetState.Sniff || State == PetState.Hiss || State == PetState.Itch || State == PetState.Shake || State == PetState.Roll
            || State == PetState.SlowBlink || State == PetState.Welcome || State == PetState.Drink || State == PetState.Trail || State == PetState.Dig || State > PetState.Dig) return;
        double dx = curX - X, dy = curY - (Y - 50 * S), dist = Math.Sqrt(dx * dx + dy * dy);
        bool level = curY > Y - 300 * S && curY < Y + 40 * S;
        if (cursorCool <= 0 && curSpeed > 1500 * S && level && Math.Abs(dx) > 60 * S && Math.Abs(dx) < 700 * S && rnd.NextDouble() < 0.12 * (Activity - 1))
        {
            cursorCool = 8;
            GoTo(curX, true, PetState.Watch);
            chase = true;
            return;
        }
        if (State == PetState.Watch)
        {
            if (Math.Abs(dx) > 4 * S) Dir = dx > 0 ? 1 : -1;
            if (dist > 450 * S) Start(PetState.Sit);
            // imleç havada, sıçrayınca erişilecek yerde ve yavaşsa: pusu kurar, sonra patiyle yakalamaya sıçrar
            else if (curY < Y - 90 * S && curY > Y - 330 * S && Math.Abs(dx) < 220 * S && curSpeed < 300 * S && rnd.NextDouble() < dt * 0.3 * (Activity - 1))
            {
                Dir = dx > 0 ? 1 : -1;
                Start(PetState.Pounce);
                pounceUp = true;
                cursorCool = Range(4, 9);
            }
            // imleç başının hemen önünde duruyorsa kafasını ona sürter
            else if (Has(PetState.HeadBump) && Math.Abs(dx) < 70 * S && Math.Abs(dy) < 45 * S && curSpeed < 60 * S && rnd.NextDouble() < dt * 2)
            {
                Dir = dx > 0 ? 1 : -1;
                Start(PetState.HeadBump);
                cursorCool = Range(8, 20);
            }
            // imleç yakında ve hiç kıpırdamıyorsa yavaşça göz kırpar (sevgi)
            else if (dist < 200 * S && curSpeed < 40 * S && rnd.NextDouble() < dt * 0.4)
            {
                Start(PetState.SlowBlink);
                cursorCool = Range(10, 25);
            }
            // imleç zemin hizasında, yakında ve yavaşsa ona pusu kurar
            else if (level && Math.Abs(dx) > 70 * S && Math.Abs(dx) < 260 * S && curSpeed < 300 * S && rnd.NextDouble() < dt * 0.35 * (Activity - 1))
            {
                Dir = dx > 0 ? 1 : -1;
                Start(PetState.Pounce);
                pounceX = curX;
                cursorCool = Range(4, 9);
            }
        }
        else if ((State == PetState.Stand || State == PetState.Sit || State == PetState.Groom) && dist < 260 * S && curSpeed < 400 * S && rnd.NextDouble() < dt * 1.5)
        {
            Dir = dx > 0 ? 1 : -1;
            Start(PetState.Watch);
            cursorCool = Range(3, 8);
        }
    }

    void Drop()
    {
        On = -1; Vx = 0; Vy = 0;
        Enter(PetState.Fall, 0);
    }

    // Düşüş ve sıçrama: inerken geçtiği ilk kenara (ya da zemine) konar
    void Fly(double dt, World w)
    {
        double hw = HalfWidth, prevY = Y;
        Vy += Gravity * S * dt;
        X += Vx * dt; Y += Vy * dt;
        if (X < w.Left + hw) { X = w.Left + hw; Vx = Math.Abs(Vx) * 0.5; }
        if (X > w.Right - hw) { X = w.Right - hw; Vx = -Math.Abs(Vx) * 0.5; }
        if (Y < w.Top) { Y = w.Top; Vy = Math.Abs(Vy) * 0.3; }
        if (Vx != 0) Dir = Vx > 0 ? 1 : -1;
        if (Vy < 0) return;
        if (CanUseWindows)
            foreach (Ledge l in w.Ledges)
                if (prevY <= l.Y && Y >= l.Y && X >= l.X1 + hw * 0.5 && X <= l.X2 - hw * 0.5) { Settle(l.Id, l.Y, l.Anchor); return; }
        if (Y >= w.Floor) Settle(0, w.Floor, 0);
    }

    void Settle(long id, double y, double x1)
    {
        On = id; onX1 = x1; Y = y; Vx = Vy = 0;
        Enter(PetState.Land, Anims["land"].Length);
    }

    // Sarkaç: kedi enseden asılı bir kütle. Kütle merkezi Verlet ile yerçekimine ve hava/eklem sönümüne göre ilerler,
    // sonra elden sabit uzaklığa çekilir; el hızlanınca gövde geride kalır, el durunca birkaç kez gidip gelir.
    // Kedi boyuna göre gerçek yerçekimi (≈64 mantıksal px ≈ 45 cm) ve kol boyu: salınım ≈ 1.1 sn. Kedi gövdesini
    // gergin tutar ve tutan el de salınımı yutar; bu yüzden sönüm güçlüdür, el durunca bir iki kez gidip gelir.
    // Bacaklar ve kuyruk gevşek sarkar: yerçekimine doğru dönmeye çalışırlar, gövdenin hareketini gecikmeyle izlerler.
    const double SwingG = 1400, SwingL = 42, SwingDamp = 4.5, SwingMax = 0.7;
    const double LimbHang = 0.6, LimbW = 7, LimbZeta = 0.3, LimbMax = 0.5;
    void Swing(double dt)
    {
        int n = Math.Max(1, (int)Math.Ceiling(dt / 0.004));
        double h = dt / n, g = SwingG * S, L = SwingL * S, before = Angle;
        for (int k = 1; k <= n; k++)
        {
            double hx = handX + (X - handX) * k / n, hy = handY + (Y - handY) * k / n;   // el adımlar boyunca düzgün ilerler
            double vx = (comX - comPx) * (1 - SwingDamp * h), vy = (comY - comPy) * (1 - SwingDamp * h);
            comPx = comX; comPy = comY;
            comX += vx; comY += vy + g * h * h;
            double dx = comX - hx, dy = comY - hy, d = Math.Sqrt(dx * dx + dy * dy);
            if (d < 1e-6) { dx = 0; dy = 1; d = 1; }
            double a = Math.Atan2(-dx, dy);
            if (Math.Abs(a) > SwingMax)                 // gövde ele fazla kalkmaz: sınırda hızı kesilir
            {
                a = Math.Sign(a) * SwingMax;
                comX = hx - Math.Sin(a) * L; comY = hy + Math.Cos(a) * L;
                comPx = comX; comPy = comY;
            }
            else { comX = hx + dx / d * L; comY = hy + dy / d * L; }
            Angle = a;
            double target = Angle * (1 - LimbHang);     // gövdeyle dünya dikeyi arasında
            limbV += (LimbW * LimbW * (target - limbW) - 2 * LimbZeta * LimbW * limbV) * h;
            limbW += limbV * h;
        }
        Limb = limbW - Angle;
        handX = X; handY = Y;
        AngVel = dt > 0 ? (Angle - before) / dt : 0;
    }

    // ---- Kullanıcı ----

    // Okşama (imleç kedinin üstünde sağa-sola gezinince) ve imleçten akıllıca kaçınma (işi engellememe)
    void InteractCursor(double dt, World w, double x1, double x2)
    {
        petCool = Math.Max(0, petCool - dt);
        dodgeCool = Math.Max(0, dodgeCool - dt);
        bool over = !double.IsNaN(lastCurX) && Math.Abs(curX - X) < 32 * S && curY >= Y - 68 * S && curY <= Y + 4 * S;
        if (!over)
        {
            hoverTime = 0;
            petSince += dt;
            if (petSince > 0.8) { petSwipes = 0; petDir = 0; }
            return;
        }
        if (State == PetState.Belly) { Start(PetState.Kick); return; }   // göbek tuzağı: imleci patileriyle yakalar, tekmeler
        if (State != PetState.Purr && State != PetState.Hiss && State != PetState.Roll && State != PetState.Held && State != PetState.Kick && petCool <= 0)
        {
            if (Math.Abs(curDx) > 1.5 * S && curSpeed > 40 * S && curSpeed < 950 * S)
            {
                int dir = curDx > 0 ? 1 : -1;
                petSince += dt;
                if (petSince > 1.2) petSwipes = 0;
                if (petDir != 0 && dir != petDir) { petSwipes++; petSince = 0; hoverTime = 0; }
                petDir = dir;
                if (petSwipes >= 2) { petSwipes = 0; petDir = 0; petCool = 3; hoverTime = 0; Pat(); return; }
            }
        }
        if (UserActive && !forcedSleep && dodgeCool <= 0 && State != PetState.Purr && State != PetState.Hiss && State != PetState.Walk && State != PetState.Run && State < PetState.Itch)
        {
            if (curSpeed < 160 * S && petSwipes == 0)
            {
                hoverTime += dt;
                if (hoverTime >= 0.9)
                {
                    hoverTime = 0; dodgeCool = 6;
                    int away = curX > X ? -1 : 1;
                    double tx = X + away * 120 * S, alt = X - away * 120 * S;
                    if (tx >= x1 && tx <= x2) GoTo(tx, false, On != 0 ? PetState.Sit : PetState.Stand);
                    else if (alt >= x1 && alt <= x2) GoTo(alt, false, On != 0 ? PetState.Sit : PetState.Stand);
                    else if (On != 0) Drop();
                }
            }
            else hoverTime = 0;
        }
    }

    public void Grab(double x, double y)
    {
        forcedSleep = false;
        hoverTime = 0; petSwipes = 0; petDir = 0; curDx = 0;
        Enter(PetState.Held, 0);
        X = lastHx = handX = x; Y = lastHy = handY = y;
        holdVx = holdVy = 0; Angle = 0; AngVel = 0; Limb = limbW = limbV = 0;
        shakeSign = shakes = 0; sinceShake = 0; shaken = false; wasHeld = true; greet = false;
        comX = comPx = x; comY = comPy = y + SwingL * S;
    }

    public void Drag(double x, double y, double dt)
    {
        if (State != PetState.Held || dt <= 0) return;
        double vx = (x - lastHx) / dt, vy = (y - lastHy) / dt;
        holdVx = holdVx * 0.6 + vx * 0.4; holdVy = holdVy * 0.6 + vy * 0.4;
        X = lastHx = x; Y = lastHy = y;
        // sarsma: el hızla bir yana bir öbür yana gider. Yarım saniye içinde art arda dört yön değişimi yeter
        sinceShake += dt;
        if (sinceShake > 0.5) shakes = 0;
        double v = Math.Abs(holdVx) > Math.Abs(holdVy) ? holdVx : holdVy;
        if (Math.Abs(v) > 900 * S)
        {
            int sign = v > 0 ? 1 : -1;
            if (shakeSign != 0 && sign != shakeSign) { shakes++; sinceShake = 0; if (shakes >= 4) shaken = true; }
            shakeSign = sign;
        }
    }

    // Bırakınca fırlatma hızıyla düşer
    public void Release()
    {
        if (State != PetState.Held) return;
        double max = 2500 * S;
        Vx = Math.Max(-max, Math.Min(max, holdVx));
        Vy = Math.Max(-max, Math.Min(max, holdVy));
        Reanchor("held", "stand");
        Angle = AngVel = Limb = 0;
        curDx = 0; hoverTime = 0;
        On = -1;
        Enter(PetState.Fall, 0);
    }

    // Sevme: yerdeyse mırlar (uyuyorsa uyanıp mırlar)
    public void Pat()
    {
        if (!OnGround) return;
        forcedSleep = false;
        hoverTime = 0;
        dodgeCool = Math.Max(dodgeCool, 2);
        if (State == PetState.Belly || State == PetState.Kick) return;
        Enter(rnd.NextDouble() < 0.3 ? PetState.Roll : PetState.Purr, 0);   // çoğunlukla mırlar, ara sıra sırtüstü yuvarlanır
        bellyUp = State == PetState.Roll && Has(PetState.Belly) && rnd.NextDouble() < 0.4;   // ... ve bazen göbeğini açık bırakır
    }

    // Çağırma: verilen x'in üstünden ekrana düşer
    public void Call(double x, World w)
    {
        forcedSleep = false;
        X = Math.Max(w.Left + HalfWidth, Math.Min(w.Right - HalfWidth, x));
        Y = w.Top - 10 * S;
        Drop();
    }

    // İmlecin konumu (fiziksel px); her karede çağrılır
    public void See(double x, double y, double dt)
    {
        curDx = double.IsNaN(lastCurX) ? 0 : x - lastCurX;
        if (!double.IsNaN(lastCurX) && dt > 0)
        {
            double dx = x - lastCurX, dy = y - lastCurY;
            curSpeed = curSpeed * 0.5 + Math.Sqrt(dx * dx + dy * dy) / dt * 0.5;
        }
        lastCurX = curX = x; lastCurY = curY = y;
    }

    // Kullanıcı yazıyor ya da kedinin yanına tıkladı: 10 sn boyunca çalıştığı pencereden uzak durur
    public void Hush() { if (Polite) hush = 10; }
    public bool Hushed { get { return Polite && hush > 0; } }

    public bool Sleeping { get { return State == PetState.Sleep; } }

    // Hatırlatma balonu açılınca olduğu yerde oturur (uyuyorsa uyanır), kapanınca az sonra kendi işine döner
    public void Wait(bool on, bool drink = false)
    {
        waiting = on; drinkWait = on && drink;
        if (on) forcedSleep = false;
        else if ((State == PetState.Sit || State == PetState.Drink) && Dur == double.MaxValue) Dur = T + Range(1, 3);
    }

    // Kullanıcı uzun aradan dönünce karşılar (uyuyorsa önce gerinip uyanır)
    public void Welcome()
    {
        if (!OnGround || waiting || State == PetState.Welcome) return;
        if (State == PetState.Sleep) { forcedSleep = false; greet = true; Start(PetState.Stretch); }
        else Start(PetState.Welcome);
    }

    public void SetSleep(bool on)
    {
        if (on) { if (OnGround && !waiting) { forcedSleep = true; Enter(PetState.Sleep, double.MaxValue); } }
        else if (State == PetState.Sleep) { forcedSleep = false; Start(PetState.Stretch); }
    }
}
