
/**
 * Client
**/

import * as runtime from './runtime/library.js';
import $Types = runtime.Types // general types
import $Public = runtime.Types.Public
import $Utils = runtime.Types.Utils
import $Extensions = runtime.Types.Extensions
import $Result = runtime.Types.Result

export type PrismaPromise<T> = $Public.PrismaPromise<T>


/**
 * Model School
 * 
 */
export type School = $Result.DefaultSelection<Prisma.$SchoolPayload>
/**
 * Model User
 * 
 */
export type User = $Result.DefaultSelection<Prisma.$UserPayload>
/**
 * Model TeacherProfile
 * 
 */
export type TeacherProfile = $Result.DefaultSelection<Prisma.$TeacherProfilePayload>
/**
 * Model TeacherSubject
 * 
 */
export type TeacherSubject = $Result.DefaultSelection<Prisma.$TeacherSubjectPayload>
/**
 * Model ClassTeacher
 * 
 */
export type ClassTeacher = $Result.DefaultSelection<Prisma.$ClassTeacherPayload>
/**
 * Model StudentProfile
 * 
 */
export type StudentProfile = $Result.DefaultSelection<Prisma.$StudentProfilePayload>
/**
 * Model AcademicSession
 * 
 */
export type AcademicSession = $Result.DefaultSelection<Prisma.$AcademicSessionPayload>
/**
 * Model AcademicTerm
 * 
 */
export type AcademicTerm = $Result.DefaultSelection<Prisma.$AcademicTermPayload>
/**
 * Model Class
 * 
 */
export type Class = $Result.DefaultSelection<Prisma.$ClassPayload>
/**
 * Model ClassArm
 * 
 */
export type ClassArm = $Result.DefaultSelection<Prisma.$ClassArmPayload>
/**
 * Model Subject
 * 
 */
export type Subject = $Result.DefaultSelection<Prisma.$SubjectPayload>
/**
 * Model Score
 * 
 */
export type Score = $Result.DefaultSelection<Prisma.$ScorePayload>

/**
 * Enums
 */
export namespace $Enums {
  export const Role: {
  SUPERADMIN: 'SUPERADMIN',
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT'
};

export type Role = (typeof Role)[keyof typeof Role]


export const Term: {
  FIRST: 'FIRST',
  SECOND: 'SECOND',
  THIRD: 'THIRD'
};

export type Term = (typeof Term)[keyof typeof Term]

}

export type Role = $Enums.Role

export const Role: typeof $Enums.Role

export type Term = $Enums.Term

export const Term: typeof $Enums.Term

/**
 * ##  Prisma Client ʲˢ
 *
 * Type-safe database client for TypeScript & Node.js
 * @example
 * ```
 * const prisma = new PrismaClient()
 * // Fetch zero or more Schools
 * const schools = await prisma.school.findMany()
 * ```
 *
 *
 * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
 */
export class PrismaClient<
  ClientOptions extends Prisma.PrismaClientOptions = Prisma.PrismaClientOptions,
  const U = 'log' extends keyof ClientOptions ? ClientOptions['log'] extends Array<Prisma.LogLevel | Prisma.LogDefinition> ? Prisma.GetEvents<ClientOptions['log']> : never : never,
  ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs
> {
  [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['other'] }

    /**
   * ##  Prisma Client ʲˢ
   *
   * Type-safe database client for TypeScript & Node.js
   * @example
   * ```
   * const prisma = new PrismaClient()
   * // Fetch zero or more Schools
   * const schools = await prisma.school.findMany()
   * ```
   *
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
   */

  constructor(optionsArg ?: Prisma.Subset<ClientOptions, Prisma.PrismaClientOptions>);
  $on<V extends U>(eventType: V, callback: (event: V extends 'query' ? Prisma.QueryEvent : Prisma.LogEvent) => void): PrismaClient;

  /**
   * Connect with the database
   */
  $connect(): $Utils.JsPromise<void>;

  /**
   * Disconnect from the database
   */
  $disconnect(): $Utils.JsPromise<void>;

/**
   * Executes a prepared raw query and returns the number of affected rows.
   * @example
   * ```
   * const result = await prisma.$executeRaw`UPDATE User SET cool = ${true} WHERE email = ${'user@email.com'};`
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Executes a raw query and returns the number of affected rows.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$executeRawUnsafe('UPDATE User SET cool = $1 WHERE email = $2 ;', true, 'user@email.com')
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Performs a prepared raw query and returns the `SELECT` data.
   * @example
   * ```
   * const result = await prisma.$queryRaw`SELECT * FROM User WHERE id = ${1} OR email = ${'user@email.com'};`
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<T>;

  /**
   * Performs a raw query and returns the `SELECT` data.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$queryRawUnsafe('SELECT * FROM User WHERE id = $1 OR email = $2;', 1, 'user@email.com')
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<T>;


  /**
   * Allows the running of a sequence of read/write operations that are guaranteed to either succeed or fail as a whole.
   * @example
   * ```
   * const [george, bob, alice] = await prisma.$transaction([
   *   prisma.user.create({ data: { name: 'George' } }),
   *   prisma.user.create({ data: { name: 'Bob' } }),
   *   prisma.user.create({ data: { name: 'Alice' } }),
   * ])
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/concepts/components/prisma-client/transactions).
   */
  $transaction<P extends Prisma.PrismaPromise<any>[]>(arg: [...P], options?: { isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<runtime.Types.Utils.UnwrapTuple<P>>

  $transaction<R>(fn: (prisma: Omit<PrismaClient, runtime.ITXClientDenyList>) => $Utils.JsPromise<R>, options?: { maxWait?: number, timeout?: number, isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<R>


  $extends: $Extensions.ExtendsHook<"extends", Prisma.TypeMapCb<ClientOptions>, ExtArgs, $Utils.Call<Prisma.TypeMapCb<ClientOptions>, {
    extArgs: ExtArgs
  }>>

      /**
   * `prisma.school`: Exposes CRUD operations for the **School** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Schools
    * const schools = await prisma.school.findMany()
    * ```
    */
  get school(): Prisma.SchoolDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.user`: Exposes CRUD operations for the **User** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Users
    * const users = await prisma.user.findMany()
    * ```
    */
  get user(): Prisma.UserDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.teacherProfile`: Exposes CRUD operations for the **TeacherProfile** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more TeacherProfiles
    * const teacherProfiles = await prisma.teacherProfile.findMany()
    * ```
    */
  get teacherProfile(): Prisma.TeacherProfileDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.teacherSubject`: Exposes CRUD operations for the **TeacherSubject** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more TeacherSubjects
    * const teacherSubjects = await prisma.teacherSubject.findMany()
    * ```
    */
  get teacherSubject(): Prisma.TeacherSubjectDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.classTeacher`: Exposes CRUD operations for the **ClassTeacher** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more ClassTeachers
    * const classTeachers = await prisma.classTeacher.findMany()
    * ```
    */
  get classTeacher(): Prisma.ClassTeacherDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.studentProfile`: Exposes CRUD operations for the **StudentProfile** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more StudentProfiles
    * const studentProfiles = await prisma.studentProfile.findMany()
    * ```
    */
  get studentProfile(): Prisma.StudentProfileDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.academicSession`: Exposes CRUD operations for the **AcademicSession** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more AcademicSessions
    * const academicSessions = await prisma.academicSession.findMany()
    * ```
    */
  get academicSession(): Prisma.AcademicSessionDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.academicTerm`: Exposes CRUD operations for the **AcademicTerm** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more AcademicTerms
    * const academicTerms = await prisma.academicTerm.findMany()
    * ```
    */
  get academicTerm(): Prisma.AcademicTermDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.class`: Exposes CRUD operations for the **Class** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Classes
    * const classes = await prisma.class.findMany()
    * ```
    */
  get class(): Prisma.ClassDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.classArm`: Exposes CRUD operations for the **ClassArm** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more ClassArms
    * const classArms = await prisma.classArm.findMany()
    * ```
    */
  get classArm(): Prisma.ClassArmDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.subject`: Exposes CRUD operations for the **Subject** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Subjects
    * const subjects = await prisma.subject.findMany()
    * ```
    */
  get subject(): Prisma.SubjectDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.score`: Exposes CRUD operations for the **Score** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Scores
    * const scores = await prisma.score.findMany()
    * ```
    */
  get score(): Prisma.ScoreDelegate<ExtArgs, ClientOptions>;
}

export namespace Prisma {
  export import DMMF = runtime.DMMF

  export type PrismaPromise<T> = $Public.PrismaPromise<T>

  /**
   * Validator
   */
  export import validator = runtime.Public.validator

  /**
   * Prisma Errors
   */
  export import PrismaClientKnownRequestError = runtime.PrismaClientKnownRequestError
  export import PrismaClientUnknownRequestError = runtime.PrismaClientUnknownRequestError
  export import PrismaClientRustPanicError = runtime.PrismaClientRustPanicError
  export import PrismaClientInitializationError = runtime.PrismaClientInitializationError
  export import PrismaClientValidationError = runtime.PrismaClientValidationError

  /**
   * Re-export of sql-template-tag
   */
  export import sql = runtime.sqltag
  export import empty = runtime.empty
  export import join = runtime.join
  export import raw = runtime.raw
  export import Sql = runtime.Sql



  /**
   * Decimal.js
   */
  export import Decimal = runtime.Decimal

  export type DecimalJsLike = runtime.DecimalJsLike

  /**
   * Metrics
   */
  export type Metrics = runtime.Metrics
  export type Metric<T> = runtime.Metric<T>
  export type MetricHistogram = runtime.MetricHistogram
  export type MetricHistogramBucket = runtime.MetricHistogramBucket

  /**
  * Extensions
  */
  export import Extension = $Extensions.UserArgs
  export import getExtensionContext = runtime.Extensions.getExtensionContext
  export import Args = $Public.Args
  export import Payload = $Public.Payload
  export import Result = $Public.Result
  export import Exact = $Public.Exact

  /**
   * Prisma Client JS version: 6.19.3
   * Query Engine version: c2990dca591cba766e3b7ef5d9e8a84796e47ab7
   */
  export type PrismaVersion = {
    client: string
  }

  export const prismaVersion: PrismaVersion

  /**
   * Utility Types
   */


  export import Bytes = runtime.Bytes
  export import JsonObject = runtime.JsonObject
  export import JsonArray = runtime.JsonArray
  export import JsonValue = runtime.JsonValue
  export import InputJsonObject = runtime.InputJsonObject
  export import InputJsonArray = runtime.InputJsonArray
  export import InputJsonValue = runtime.InputJsonValue

  /**
   * Types of the values used to represent different kinds of `null` values when working with JSON fields.
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  namespace NullTypes {
    /**
    * Type of `Prisma.DbNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.DbNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class DbNull {
      private DbNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.JsonNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.JsonNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class JsonNull {
      private JsonNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.AnyNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.AnyNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class AnyNull {
      private AnyNull: never
      private constructor()
    }
  }

  /**
   * Helper for filtering JSON entries that have `null` on the database (empty on the db)
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const DbNull: NullTypes.DbNull

  /**
   * Helper for filtering JSON entries that have JSON `null` values (not empty on the db)
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const JsonNull: NullTypes.JsonNull

  /**
   * Helper for filtering JSON entries that are `Prisma.DbNull` or `Prisma.JsonNull`
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const AnyNull: NullTypes.AnyNull

  type SelectAndInclude = {
    select: any
    include: any
  }

  type SelectAndOmit = {
    select: any
    omit: any
  }

  /**
   * Get the type of the value, that the Promise holds.
   */
  export type PromiseType<T extends PromiseLike<any>> = T extends PromiseLike<infer U> ? U : T;

  /**
   * Get the return type of a function which returns a Promise.
   */
  export type PromiseReturnType<T extends (...args: any) => $Utils.JsPromise<any>> = PromiseType<ReturnType<T>>

  /**
   * From T, pick a set of properties whose keys are in the union K
   */
  type Prisma__Pick<T, K extends keyof T> = {
      [P in K]: T[P];
  };


  export type Enumerable<T> = T | Array<T>;

  export type RequiredKeys<T> = {
    [K in keyof T]-?: {} extends Prisma__Pick<T, K> ? never : K
  }[keyof T]

  export type TruthyKeys<T> = keyof {
    [K in keyof T as T[K] extends false | undefined | null ? never : K]: K
  }

  export type TrueKeys<T> = TruthyKeys<Prisma__Pick<T, RequiredKeys<T>>>

  /**
   * Subset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection
   */
  export type Subset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never;
  };

  /**
   * SelectSubset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection.
   * Additionally, it validates, if both select and include are present. If the case, it errors.
   */
  export type SelectSubset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    (T extends SelectAndInclude
      ? 'Please either choose `select` or `include`.'
      : T extends SelectAndOmit
        ? 'Please either choose `select` or `omit`.'
        : {})

  /**
   * Subset + Intersection
   * @desc From `T` pick properties that exist in `U` and intersect `K`
   */
  export type SubsetIntersection<T, U, K> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    K

  type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never };

  /**
   * XOR is needed to have a real mutually exclusive union type
   * https://stackoverflow.com/questions/42123407/does-typescript-support-mutually-exclusive-types
   */
  type XOR<T, U> =
    T extends object ?
    U extends object ?
      (Without<T, U> & U) | (Without<U, T> & T)
    : U : T


  /**
   * Is T a Record?
   */
  type IsObject<T extends any> = T extends Array<any>
  ? False
  : T extends Date
  ? False
  : T extends Uint8Array
  ? False
  : T extends BigInt
  ? False
  : T extends object
  ? True
  : False


  /**
   * If it's T[], return T
   */
  export type UnEnumerate<T extends unknown> = T extends Array<infer U> ? U : T

  /**
   * From ts-toolbelt
   */

  type __Either<O extends object, K extends Key> = Omit<O, K> &
    {
      // Merge all but K
      [P in K]: Prisma__Pick<O, P & keyof O> // With K possibilities
    }[K]

  type EitherStrict<O extends object, K extends Key> = Strict<__Either<O, K>>

  type EitherLoose<O extends object, K extends Key> = ComputeRaw<__Either<O, K>>

  type _Either<
    O extends object,
    K extends Key,
    strict extends Boolean
  > = {
    1: EitherStrict<O, K>
    0: EitherLoose<O, K>
  }[strict]

  type Either<
    O extends object,
    K extends Key,
    strict extends Boolean = 1
  > = O extends unknown ? _Either<O, K, strict> : never

  export type Union = any

  type PatchUndefined<O extends object, O1 extends object> = {
    [K in keyof O]: O[K] extends undefined ? At<O1, K> : O[K]
  } & {}

  /** Helper Types for "Merge" **/
  export type IntersectOf<U extends Union> = (
    U extends unknown ? (k: U) => void : never
  ) extends (k: infer I) => void
    ? I
    : never

  export type Overwrite<O extends object, O1 extends object> = {
      [K in keyof O]: K extends keyof O1 ? O1[K] : O[K];
  } & {};

  type _Merge<U extends object> = IntersectOf<Overwrite<U, {
      [K in keyof U]-?: At<U, K>;
  }>>;

  type Key = string | number | symbol;
  type AtBasic<O extends object, K extends Key> = K extends keyof O ? O[K] : never;
  type AtStrict<O extends object, K extends Key> = O[K & keyof O];
  type AtLoose<O extends object, K extends Key> = O extends unknown ? AtStrict<O, K> : never;
  export type At<O extends object, K extends Key, strict extends Boolean = 1> = {
      1: AtStrict<O, K>;
      0: AtLoose<O, K>;
  }[strict];

  export type ComputeRaw<A extends any> = A extends Function ? A : {
    [K in keyof A]: A[K];
  } & {};

  export type OptionalFlat<O> = {
    [K in keyof O]?: O[K];
  } & {};

  type _Record<K extends keyof any, T> = {
    [P in K]: T;
  };

  // cause typescript not to expand types and preserve names
  type NoExpand<T> = T extends unknown ? T : never;

  // this type assumes the passed object is entirely optional
  type AtLeast<O extends object, K extends string> = NoExpand<
    O extends unknown
    ? | (K extends keyof O ? { [P in K]: O[P] } & O : O)
      | {[P in keyof O as P extends K ? P : never]-?: O[P]} & O
    : never>;

  type _Strict<U, _U = U> = U extends unknown ? U & OptionalFlat<_Record<Exclude<Keys<_U>, keyof U>, never>> : never;

  export type Strict<U extends object> = ComputeRaw<_Strict<U>>;
  /** End Helper Types for "Merge" **/

  export type Merge<U extends object> = ComputeRaw<_Merge<Strict<U>>>;

  /**
  A [[Boolean]]
  */
  export type Boolean = True | False

  // /**
  // 1
  // */
  export type True = 1

  /**
  0
  */
  export type False = 0

  export type Not<B extends Boolean> = {
    0: 1
    1: 0
  }[B]

  export type Extends<A1 extends any, A2 extends any> = [A1] extends [never]
    ? 0 // anything `never` is false
    : A1 extends A2
    ? 1
    : 0

  export type Has<U extends Union, U1 extends Union> = Not<
    Extends<Exclude<U1, U>, U1>
  >

  export type Or<B1 extends Boolean, B2 extends Boolean> = {
    0: {
      0: 0
      1: 1
    }
    1: {
      0: 1
      1: 1
    }
  }[B1][B2]

  export type Keys<U extends Union> = U extends unknown ? keyof U : never

  type Cast<A, B> = A extends B ? A : B;

  export const type: unique symbol;



  /**
   * Used by group by
   */

  export type GetScalarType<T, O> = O extends object ? {
    [P in keyof T]: P extends keyof O
      ? O[P]
      : never
  } : never

  type FieldPaths<
    T,
    U = Omit<T, '_avg' | '_sum' | '_count' | '_min' | '_max'>
  > = IsObject<T> extends True ? U : T

  type GetHavingFields<T> = {
    [K in keyof T]: Or<
      Or<Extends<'OR', K>, Extends<'AND', K>>,
      Extends<'NOT', K>
    > extends True
      ? // infer is only needed to not hit TS limit
        // based on the brilliant idea of Pierre-Antoine Mills
        // https://github.com/microsoft/TypeScript/issues/30188#issuecomment-478938437
        T[K] extends infer TK
        ? GetHavingFields<UnEnumerate<TK> extends object ? Merge<UnEnumerate<TK>> : never>
        : never
      : {} extends FieldPaths<T[K]>
      ? never
      : K
  }[keyof T]

  /**
   * Convert tuple to union
   */
  type _TupleToUnion<T> = T extends (infer E)[] ? E : never
  type TupleToUnion<K extends readonly any[]> = _TupleToUnion<K>
  type MaybeTupleToUnion<T> = T extends any[] ? TupleToUnion<T> : T

  /**
   * Like `Pick`, but additionally can also accept an array of keys
   */
  type PickEnumerable<T, K extends Enumerable<keyof T> | keyof T> = Prisma__Pick<T, MaybeTupleToUnion<K>>

  /**
   * Exclude all keys with underscores
   */
  type ExcludeUnderscoreKeys<T extends string> = T extends `_${string}` ? never : T


  export type FieldRef<Model, FieldType> = runtime.FieldRef<Model, FieldType>

  type FieldRefInputType<Model, FieldType> = Model extends never ? never : FieldRef<Model, FieldType>


  export const ModelName: {
    School: 'School',
    User: 'User',
    TeacherProfile: 'TeacherProfile',
    TeacherSubject: 'TeacherSubject',
    ClassTeacher: 'ClassTeacher',
    StudentProfile: 'StudentProfile',
    AcademicSession: 'AcademicSession',
    AcademicTerm: 'AcademicTerm',
    Class: 'Class',
    ClassArm: 'ClassArm',
    Subject: 'Subject',
    Score: 'Score'
  };

  export type ModelName = (typeof ModelName)[keyof typeof ModelName]


  export type Datasources = {
    db?: Datasource
  }

  interface TypeMapCb<ClientOptions = {}> extends $Utils.Fn<{extArgs: $Extensions.InternalArgs }, $Utils.Record<string, any>> {
    returns: Prisma.TypeMap<this['params']['extArgs'], ClientOptions extends { omit: infer OmitOptions } ? OmitOptions : {}>
  }

  export type TypeMap<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> = {
    globalOmitOptions: {
      omit: GlobalOmitOptions
    }
    meta: {
      modelProps: "school" | "user" | "teacherProfile" | "teacherSubject" | "classTeacher" | "studentProfile" | "academicSession" | "academicTerm" | "class" | "classArm" | "subject" | "score"
      txIsolationLevel: Prisma.TransactionIsolationLevel
    }
    model: {
      School: {
        payload: Prisma.$SchoolPayload<ExtArgs>
        fields: Prisma.SchoolFieldRefs
        operations: {
          findUnique: {
            args: Prisma.SchoolFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.SchoolFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>
          }
          findFirst: {
            args: Prisma.SchoolFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.SchoolFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>
          }
          findMany: {
            args: Prisma.SchoolFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>[]
          }
          create: {
            args: Prisma.SchoolCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>
          }
          createMany: {
            args: Prisma.SchoolCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.SchoolCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>[]
          }
          delete: {
            args: Prisma.SchoolDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>
          }
          update: {
            args: Prisma.SchoolUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>
          }
          deleteMany: {
            args: Prisma.SchoolDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.SchoolUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.SchoolUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>[]
          }
          upsert: {
            args: Prisma.SchoolUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SchoolPayload>
          }
          aggregate: {
            args: Prisma.SchoolAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateSchool>
          }
          groupBy: {
            args: Prisma.SchoolGroupByArgs<ExtArgs>
            result: $Utils.Optional<SchoolGroupByOutputType>[]
          }
          count: {
            args: Prisma.SchoolCountArgs<ExtArgs>
            result: $Utils.Optional<SchoolCountAggregateOutputType> | number
          }
        }
      }
      User: {
        payload: Prisma.$UserPayload<ExtArgs>
        fields: Prisma.UserFieldRefs
        operations: {
          findUnique: {
            args: Prisma.UserFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.UserFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          findFirst: {
            args: Prisma.UserFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.UserFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          findMany: {
            args: Prisma.UserFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>[]
          }
          create: {
            args: Prisma.UserCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          createMany: {
            args: Prisma.UserCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.UserCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>[]
          }
          delete: {
            args: Prisma.UserDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          update: {
            args: Prisma.UserUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          deleteMany: {
            args: Prisma.UserDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.UserUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.UserUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>[]
          }
          upsert: {
            args: Prisma.UserUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          aggregate: {
            args: Prisma.UserAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateUser>
          }
          groupBy: {
            args: Prisma.UserGroupByArgs<ExtArgs>
            result: $Utils.Optional<UserGroupByOutputType>[]
          }
          count: {
            args: Prisma.UserCountArgs<ExtArgs>
            result: $Utils.Optional<UserCountAggregateOutputType> | number
          }
        }
      }
      TeacherProfile: {
        payload: Prisma.$TeacherProfilePayload<ExtArgs>
        fields: Prisma.TeacherProfileFieldRefs
        operations: {
          findUnique: {
            args: Prisma.TeacherProfileFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.TeacherProfileFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>
          }
          findFirst: {
            args: Prisma.TeacherProfileFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.TeacherProfileFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>
          }
          findMany: {
            args: Prisma.TeacherProfileFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>[]
          }
          create: {
            args: Prisma.TeacherProfileCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>
          }
          createMany: {
            args: Prisma.TeacherProfileCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.TeacherProfileCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>[]
          }
          delete: {
            args: Prisma.TeacherProfileDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>
          }
          update: {
            args: Prisma.TeacherProfileUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>
          }
          deleteMany: {
            args: Prisma.TeacherProfileDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.TeacherProfileUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.TeacherProfileUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>[]
          }
          upsert: {
            args: Prisma.TeacherProfileUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherProfilePayload>
          }
          aggregate: {
            args: Prisma.TeacherProfileAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateTeacherProfile>
          }
          groupBy: {
            args: Prisma.TeacherProfileGroupByArgs<ExtArgs>
            result: $Utils.Optional<TeacherProfileGroupByOutputType>[]
          }
          count: {
            args: Prisma.TeacherProfileCountArgs<ExtArgs>
            result: $Utils.Optional<TeacherProfileCountAggregateOutputType> | number
          }
        }
      }
      TeacherSubject: {
        payload: Prisma.$TeacherSubjectPayload<ExtArgs>
        fields: Prisma.TeacherSubjectFieldRefs
        operations: {
          findUnique: {
            args: Prisma.TeacherSubjectFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.TeacherSubjectFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>
          }
          findFirst: {
            args: Prisma.TeacherSubjectFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.TeacherSubjectFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>
          }
          findMany: {
            args: Prisma.TeacherSubjectFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>[]
          }
          create: {
            args: Prisma.TeacherSubjectCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>
          }
          createMany: {
            args: Prisma.TeacherSubjectCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.TeacherSubjectCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>[]
          }
          delete: {
            args: Prisma.TeacherSubjectDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>
          }
          update: {
            args: Prisma.TeacherSubjectUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>
          }
          deleteMany: {
            args: Prisma.TeacherSubjectDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.TeacherSubjectUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.TeacherSubjectUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>[]
          }
          upsert: {
            args: Prisma.TeacherSubjectUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TeacherSubjectPayload>
          }
          aggregate: {
            args: Prisma.TeacherSubjectAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateTeacherSubject>
          }
          groupBy: {
            args: Prisma.TeacherSubjectGroupByArgs<ExtArgs>
            result: $Utils.Optional<TeacherSubjectGroupByOutputType>[]
          }
          count: {
            args: Prisma.TeacherSubjectCountArgs<ExtArgs>
            result: $Utils.Optional<TeacherSubjectCountAggregateOutputType> | number
          }
        }
      }
      ClassTeacher: {
        payload: Prisma.$ClassTeacherPayload<ExtArgs>
        fields: Prisma.ClassTeacherFieldRefs
        operations: {
          findUnique: {
            args: Prisma.ClassTeacherFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.ClassTeacherFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>
          }
          findFirst: {
            args: Prisma.ClassTeacherFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.ClassTeacherFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>
          }
          findMany: {
            args: Prisma.ClassTeacherFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>[]
          }
          create: {
            args: Prisma.ClassTeacherCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>
          }
          createMany: {
            args: Prisma.ClassTeacherCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.ClassTeacherCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>[]
          }
          delete: {
            args: Prisma.ClassTeacherDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>
          }
          update: {
            args: Prisma.ClassTeacherUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>
          }
          deleteMany: {
            args: Prisma.ClassTeacherDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.ClassTeacherUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.ClassTeacherUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>[]
          }
          upsert: {
            args: Prisma.ClassTeacherUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassTeacherPayload>
          }
          aggregate: {
            args: Prisma.ClassTeacherAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateClassTeacher>
          }
          groupBy: {
            args: Prisma.ClassTeacherGroupByArgs<ExtArgs>
            result: $Utils.Optional<ClassTeacherGroupByOutputType>[]
          }
          count: {
            args: Prisma.ClassTeacherCountArgs<ExtArgs>
            result: $Utils.Optional<ClassTeacherCountAggregateOutputType> | number
          }
        }
      }
      StudentProfile: {
        payload: Prisma.$StudentProfilePayload<ExtArgs>
        fields: Prisma.StudentProfileFieldRefs
        operations: {
          findUnique: {
            args: Prisma.StudentProfileFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.StudentProfileFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>
          }
          findFirst: {
            args: Prisma.StudentProfileFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.StudentProfileFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>
          }
          findMany: {
            args: Prisma.StudentProfileFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>[]
          }
          create: {
            args: Prisma.StudentProfileCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>
          }
          createMany: {
            args: Prisma.StudentProfileCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.StudentProfileCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>[]
          }
          delete: {
            args: Prisma.StudentProfileDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>
          }
          update: {
            args: Prisma.StudentProfileUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>
          }
          deleteMany: {
            args: Prisma.StudentProfileDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.StudentProfileUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.StudentProfileUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>[]
          }
          upsert: {
            args: Prisma.StudentProfileUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$StudentProfilePayload>
          }
          aggregate: {
            args: Prisma.StudentProfileAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateStudentProfile>
          }
          groupBy: {
            args: Prisma.StudentProfileGroupByArgs<ExtArgs>
            result: $Utils.Optional<StudentProfileGroupByOutputType>[]
          }
          count: {
            args: Prisma.StudentProfileCountArgs<ExtArgs>
            result: $Utils.Optional<StudentProfileCountAggregateOutputType> | number
          }
        }
      }
      AcademicSession: {
        payload: Prisma.$AcademicSessionPayload<ExtArgs>
        fields: Prisma.AcademicSessionFieldRefs
        operations: {
          findUnique: {
            args: Prisma.AcademicSessionFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.AcademicSessionFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>
          }
          findFirst: {
            args: Prisma.AcademicSessionFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.AcademicSessionFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>
          }
          findMany: {
            args: Prisma.AcademicSessionFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>[]
          }
          create: {
            args: Prisma.AcademicSessionCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>
          }
          createMany: {
            args: Prisma.AcademicSessionCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.AcademicSessionCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>[]
          }
          delete: {
            args: Prisma.AcademicSessionDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>
          }
          update: {
            args: Prisma.AcademicSessionUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>
          }
          deleteMany: {
            args: Prisma.AcademicSessionDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.AcademicSessionUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.AcademicSessionUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>[]
          }
          upsert: {
            args: Prisma.AcademicSessionUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicSessionPayload>
          }
          aggregate: {
            args: Prisma.AcademicSessionAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateAcademicSession>
          }
          groupBy: {
            args: Prisma.AcademicSessionGroupByArgs<ExtArgs>
            result: $Utils.Optional<AcademicSessionGroupByOutputType>[]
          }
          count: {
            args: Prisma.AcademicSessionCountArgs<ExtArgs>
            result: $Utils.Optional<AcademicSessionCountAggregateOutputType> | number
          }
        }
      }
      AcademicTerm: {
        payload: Prisma.$AcademicTermPayload<ExtArgs>
        fields: Prisma.AcademicTermFieldRefs
        operations: {
          findUnique: {
            args: Prisma.AcademicTermFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.AcademicTermFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>
          }
          findFirst: {
            args: Prisma.AcademicTermFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.AcademicTermFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>
          }
          findMany: {
            args: Prisma.AcademicTermFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>[]
          }
          create: {
            args: Prisma.AcademicTermCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>
          }
          createMany: {
            args: Prisma.AcademicTermCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.AcademicTermCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>[]
          }
          delete: {
            args: Prisma.AcademicTermDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>
          }
          update: {
            args: Prisma.AcademicTermUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>
          }
          deleteMany: {
            args: Prisma.AcademicTermDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.AcademicTermUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.AcademicTermUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>[]
          }
          upsert: {
            args: Prisma.AcademicTermUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AcademicTermPayload>
          }
          aggregate: {
            args: Prisma.AcademicTermAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateAcademicTerm>
          }
          groupBy: {
            args: Prisma.AcademicTermGroupByArgs<ExtArgs>
            result: $Utils.Optional<AcademicTermGroupByOutputType>[]
          }
          count: {
            args: Prisma.AcademicTermCountArgs<ExtArgs>
            result: $Utils.Optional<AcademicTermCountAggregateOutputType> | number
          }
        }
      }
      Class: {
        payload: Prisma.$ClassPayload<ExtArgs>
        fields: Prisma.ClassFieldRefs
        operations: {
          findUnique: {
            args: Prisma.ClassFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.ClassFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>
          }
          findFirst: {
            args: Prisma.ClassFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.ClassFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>
          }
          findMany: {
            args: Prisma.ClassFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>[]
          }
          create: {
            args: Prisma.ClassCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>
          }
          createMany: {
            args: Prisma.ClassCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.ClassCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>[]
          }
          delete: {
            args: Prisma.ClassDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>
          }
          update: {
            args: Prisma.ClassUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>
          }
          deleteMany: {
            args: Prisma.ClassDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.ClassUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.ClassUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>[]
          }
          upsert: {
            args: Prisma.ClassUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassPayload>
          }
          aggregate: {
            args: Prisma.ClassAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateClass>
          }
          groupBy: {
            args: Prisma.ClassGroupByArgs<ExtArgs>
            result: $Utils.Optional<ClassGroupByOutputType>[]
          }
          count: {
            args: Prisma.ClassCountArgs<ExtArgs>
            result: $Utils.Optional<ClassCountAggregateOutputType> | number
          }
        }
      }
      ClassArm: {
        payload: Prisma.$ClassArmPayload<ExtArgs>
        fields: Prisma.ClassArmFieldRefs
        operations: {
          findUnique: {
            args: Prisma.ClassArmFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.ClassArmFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>
          }
          findFirst: {
            args: Prisma.ClassArmFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.ClassArmFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>
          }
          findMany: {
            args: Prisma.ClassArmFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>[]
          }
          create: {
            args: Prisma.ClassArmCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>
          }
          createMany: {
            args: Prisma.ClassArmCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.ClassArmCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>[]
          }
          delete: {
            args: Prisma.ClassArmDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>
          }
          update: {
            args: Prisma.ClassArmUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>
          }
          deleteMany: {
            args: Prisma.ClassArmDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.ClassArmUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.ClassArmUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>[]
          }
          upsert: {
            args: Prisma.ClassArmUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ClassArmPayload>
          }
          aggregate: {
            args: Prisma.ClassArmAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateClassArm>
          }
          groupBy: {
            args: Prisma.ClassArmGroupByArgs<ExtArgs>
            result: $Utils.Optional<ClassArmGroupByOutputType>[]
          }
          count: {
            args: Prisma.ClassArmCountArgs<ExtArgs>
            result: $Utils.Optional<ClassArmCountAggregateOutputType> | number
          }
        }
      }
      Subject: {
        payload: Prisma.$SubjectPayload<ExtArgs>
        fields: Prisma.SubjectFieldRefs
        operations: {
          findUnique: {
            args: Prisma.SubjectFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.SubjectFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>
          }
          findFirst: {
            args: Prisma.SubjectFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.SubjectFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>
          }
          findMany: {
            args: Prisma.SubjectFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>[]
          }
          create: {
            args: Prisma.SubjectCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>
          }
          createMany: {
            args: Prisma.SubjectCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.SubjectCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>[]
          }
          delete: {
            args: Prisma.SubjectDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>
          }
          update: {
            args: Prisma.SubjectUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>
          }
          deleteMany: {
            args: Prisma.SubjectDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.SubjectUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.SubjectUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>[]
          }
          upsert: {
            args: Prisma.SubjectUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$SubjectPayload>
          }
          aggregate: {
            args: Prisma.SubjectAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateSubject>
          }
          groupBy: {
            args: Prisma.SubjectGroupByArgs<ExtArgs>
            result: $Utils.Optional<SubjectGroupByOutputType>[]
          }
          count: {
            args: Prisma.SubjectCountArgs<ExtArgs>
            result: $Utils.Optional<SubjectCountAggregateOutputType> | number
          }
        }
      }
      Score: {
        payload: Prisma.$ScorePayload<ExtArgs>
        fields: Prisma.ScoreFieldRefs
        operations: {
          findUnique: {
            args: Prisma.ScoreFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.ScoreFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>
          }
          findFirst: {
            args: Prisma.ScoreFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.ScoreFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>
          }
          findMany: {
            args: Prisma.ScoreFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>[]
          }
          create: {
            args: Prisma.ScoreCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>
          }
          createMany: {
            args: Prisma.ScoreCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.ScoreCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>[]
          }
          delete: {
            args: Prisma.ScoreDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>
          }
          update: {
            args: Prisma.ScoreUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>
          }
          deleteMany: {
            args: Prisma.ScoreDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.ScoreUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.ScoreUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>[]
          }
          upsert: {
            args: Prisma.ScoreUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScorePayload>
          }
          aggregate: {
            args: Prisma.ScoreAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateScore>
          }
          groupBy: {
            args: Prisma.ScoreGroupByArgs<ExtArgs>
            result: $Utils.Optional<ScoreGroupByOutputType>[]
          }
          count: {
            args: Prisma.ScoreCountArgs<ExtArgs>
            result: $Utils.Optional<ScoreCountAggregateOutputType> | number
          }
        }
      }
    }
  } & {
    other: {
      payload: any
      operations: {
        $executeRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $executeRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
        $queryRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $queryRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
      }
    }
  }
  export const defineExtension: $Extensions.ExtendsHook<"define", Prisma.TypeMapCb, $Extensions.DefaultArgs>
  export type DefaultPrismaClient = PrismaClient
  export type ErrorFormat = 'pretty' | 'colorless' | 'minimal'
  export interface PrismaClientOptions {
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasources?: Datasources
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasourceUrl?: string
    /**
     * @default "colorless"
     */
    errorFormat?: ErrorFormat
    /**
     * @example
     * ```
     * // Shorthand for `emit: 'stdout'`
     * log: ['query', 'info', 'warn', 'error']
     * 
     * // Emit as events only
     * log: [
     *   { emit: 'event', level: 'query' },
     *   { emit: 'event', level: 'info' },
     *   { emit: 'event', level: 'warn' }
     *   { emit: 'event', level: 'error' }
     * ]
     * 
     * / Emit as events and log to stdout
     * og: [
     *  { emit: 'stdout', level: 'query' },
     *  { emit: 'stdout', level: 'info' },
     *  { emit: 'stdout', level: 'warn' }
     *  { emit: 'stdout', level: 'error' }
     * 
     * ```
     * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/logging#the-log-option).
     */
    log?: (LogLevel | LogDefinition)[]
    /**
     * The default values for transactionOptions
     * maxWait ?= 2000
     * timeout ?= 5000
     */
    transactionOptions?: {
      maxWait?: number
      timeout?: number
      isolationLevel?: Prisma.TransactionIsolationLevel
    }
    /**
     * Instance of a Driver Adapter, e.g., like one provided by `@prisma/adapter-planetscale`
     */
    adapter?: runtime.SqlDriverAdapterFactory | null
    /**
     * Global configuration for omitting model fields by default.
     * 
     * @example
     * ```
     * const prisma = new PrismaClient({
     *   omit: {
     *     user: {
     *       password: true
     *     }
     *   }
     * })
     * ```
     */
    omit?: Prisma.GlobalOmitConfig
  }
  export type GlobalOmitConfig = {
    school?: SchoolOmit
    user?: UserOmit
    teacherProfile?: TeacherProfileOmit
    teacherSubject?: TeacherSubjectOmit
    classTeacher?: ClassTeacherOmit
    studentProfile?: StudentProfileOmit
    academicSession?: AcademicSessionOmit
    academicTerm?: AcademicTermOmit
    class?: ClassOmit
    classArm?: ClassArmOmit
    subject?: SubjectOmit
    score?: ScoreOmit
  }

  /* Types for Logging */
  export type LogLevel = 'info' | 'query' | 'warn' | 'error'
  export type LogDefinition = {
    level: LogLevel
    emit: 'stdout' | 'event'
  }

  export type CheckIsLogLevel<T> = T extends LogLevel ? T : never;

  export type GetLogType<T> = CheckIsLogLevel<
    T extends LogDefinition ? T['level'] : T
  >;

  export type GetEvents<T extends any[]> = T extends Array<LogLevel | LogDefinition>
    ? GetLogType<T[number]>
    : never;

  export type QueryEvent = {
    timestamp: Date
    query: string
    params: string
    duration: number
    target: string
  }

  export type LogEvent = {
    timestamp: Date
    message: string
    target: string
  }
  /* End Types for Logging */


  export type PrismaAction =
    | 'findUnique'
    | 'findUniqueOrThrow'
    | 'findMany'
    | 'findFirst'
    | 'findFirstOrThrow'
    | 'create'
    | 'createMany'
    | 'createManyAndReturn'
    | 'update'
    | 'updateMany'
    | 'updateManyAndReturn'
    | 'upsert'
    | 'delete'
    | 'deleteMany'
    | 'executeRaw'
    | 'queryRaw'
    | 'aggregate'
    | 'count'
    | 'runCommandRaw'
    | 'findRaw'
    | 'groupBy'

  // tested in getLogLevel.test.ts
  export function getLogLevel(log: Array<LogLevel | LogDefinition>): LogLevel | undefined;

  /**
   * `PrismaClient` proxy available in interactive transactions.
   */
  export type TransactionClient = Omit<Prisma.DefaultPrismaClient, runtime.ITXClientDenyList>

  export type Datasource = {
    url?: string
  }

  /**
   * Count Types
   */


  /**
   * Count Type SchoolCountOutputType
   */

  export type SchoolCountOutputType = {
    sessions: number
    terms: number
    classes: number
    users: number
  }

  export type SchoolCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    sessions?: boolean | SchoolCountOutputTypeCountSessionsArgs
    terms?: boolean | SchoolCountOutputTypeCountTermsArgs
    classes?: boolean | SchoolCountOutputTypeCountClassesArgs
    users?: boolean | SchoolCountOutputTypeCountUsersArgs
  }

  // Custom InputTypes
  /**
   * SchoolCountOutputType without action
   */
  export type SchoolCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the SchoolCountOutputType
     */
    select?: SchoolCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * SchoolCountOutputType without action
   */
  export type SchoolCountOutputTypeCountSessionsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AcademicSessionWhereInput
  }

  /**
   * SchoolCountOutputType without action
   */
  export type SchoolCountOutputTypeCountTermsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AcademicTermWhereInput
  }

  /**
   * SchoolCountOutputType without action
   */
  export type SchoolCountOutputTypeCountClassesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassWhereInput
  }

  /**
   * SchoolCountOutputType without action
   */
  export type SchoolCountOutputTypeCountUsersArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: UserWhereInput
  }


  /**
   * Count Type TeacherProfileCountOutputType
   */

  export type TeacherProfileCountOutputType = {
    subjectAssignments: number
    classTeacherRoles: number
  }

  export type TeacherProfileCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    subjectAssignments?: boolean | TeacherProfileCountOutputTypeCountSubjectAssignmentsArgs
    classTeacherRoles?: boolean | TeacherProfileCountOutputTypeCountClassTeacherRolesArgs
  }

  // Custom InputTypes
  /**
   * TeacherProfileCountOutputType without action
   */
  export type TeacherProfileCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfileCountOutputType
     */
    select?: TeacherProfileCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * TeacherProfileCountOutputType without action
   */
  export type TeacherProfileCountOutputTypeCountSubjectAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TeacherSubjectWhereInput
  }

  /**
   * TeacherProfileCountOutputType without action
   */
  export type TeacherProfileCountOutputTypeCountClassTeacherRolesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassTeacherWhereInput
  }


  /**
   * Count Type StudentProfileCountOutputType
   */

  export type StudentProfileCountOutputType = {
    scores: number
  }

  export type StudentProfileCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    scores?: boolean | StudentProfileCountOutputTypeCountScoresArgs
  }

  // Custom InputTypes
  /**
   * StudentProfileCountOutputType without action
   */
  export type StudentProfileCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfileCountOutputType
     */
    select?: StudentProfileCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * StudentProfileCountOutputType without action
   */
  export type StudentProfileCountOutputTypeCountScoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ScoreWhereInput
  }


  /**
   * Count Type AcademicSessionCountOutputType
   */

  export type AcademicSessionCountOutputType = {
    terms: number
    scores: number
  }

  export type AcademicSessionCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    terms?: boolean | AcademicSessionCountOutputTypeCountTermsArgs
    scores?: boolean | AcademicSessionCountOutputTypeCountScoresArgs
  }

  // Custom InputTypes
  /**
   * AcademicSessionCountOutputType without action
   */
  export type AcademicSessionCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSessionCountOutputType
     */
    select?: AcademicSessionCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * AcademicSessionCountOutputType without action
   */
  export type AcademicSessionCountOutputTypeCountTermsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AcademicTermWhereInput
  }

  /**
   * AcademicSessionCountOutputType without action
   */
  export type AcademicSessionCountOutputTypeCountScoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ScoreWhereInput
  }


  /**
   * Count Type AcademicTermCountOutputType
   */

  export type AcademicTermCountOutputType = {
    scores: number
  }

  export type AcademicTermCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    scores?: boolean | AcademicTermCountOutputTypeCountScoresArgs
  }

  // Custom InputTypes
  /**
   * AcademicTermCountOutputType without action
   */
  export type AcademicTermCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTermCountOutputType
     */
    select?: AcademicTermCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * AcademicTermCountOutputType without action
   */
  export type AcademicTermCountOutputTypeCountScoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ScoreWhereInput
  }


  /**
   * Count Type ClassCountOutputType
   */

  export type ClassCountOutputType = {
    students: number
    arms: number
    subjects: number
    subjectAssignments: number
    classTeachers: number
  }

  export type ClassCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    students?: boolean | ClassCountOutputTypeCountStudentsArgs
    arms?: boolean | ClassCountOutputTypeCountArmsArgs
    subjects?: boolean | ClassCountOutputTypeCountSubjectsArgs
    subjectAssignments?: boolean | ClassCountOutputTypeCountSubjectAssignmentsArgs
    classTeachers?: boolean | ClassCountOutputTypeCountClassTeachersArgs
  }

  // Custom InputTypes
  /**
   * ClassCountOutputType without action
   */
  export type ClassCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassCountOutputType
     */
    select?: ClassCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * ClassCountOutputType without action
   */
  export type ClassCountOutputTypeCountStudentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: StudentProfileWhereInput
  }

  /**
   * ClassCountOutputType without action
   */
  export type ClassCountOutputTypeCountArmsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassArmWhereInput
  }

  /**
   * ClassCountOutputType without action
   */
  export type ClassCountOutputTypeCountSubjectsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: SubjectWhereInput
  }

  /**
   * ClassCountOutputType without action
   */
  export type ClassCountOutputTypeCountSubjectAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TeacherSubjectWhereInput
  }

  /**
   * ClassCountOutputType without action
   */
  export type ClassCountOutputTypeCountClassTeachersArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassTeacherWhereInput
  }


  /**
   * Count Type ClassArmCountOutputType
   */

  export type ClassArmCountOutputType = {
    students: number
    subjects: number
    subjectAssignments: number
    classTeachers: number
  }

  export type ClassArmCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    students?: boolean | ClassArmCountOutputTypeCountStudentsArgs
    subjects?: boolean | ClassArmCountOutputTypeCountSubjectsArgs
    subjectAssignments?: boolean | ClassArmCountOutputTypeCountSubjectAssignmentsArgs
    classTeachers?: boolean | ClassArmCountOutputTypeCountClassTeachersArgs
  }

  // Custom InputTypes
  /**
   * ClassArmCountOutputType without action
   */
  export type ClassArmCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArmCountOutputType
     */
    select?: ClassArmCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * ClassArmCountOutputType without action
   */
  export type ClassArmCountOutputTypeCountStudentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: StudentProfileWhereInput
  }

  /**
   * ClassArmCountOutputType without action
   */
  export type ClassArmCountOutputTypeCountSubjectsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: SubjectWhereInput
  }

  /**
   * ClassArmCountOutputType without action
   */
  export type ClassArmCountOutputTypeCountSubjectAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TeacherSubjectWhereInput
  }

  /**
   * ClassArmCountOutputType without action
   */
  export type ClassArmCountOutputTypeCountClassTeachersArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassTeacherWhereInput
  }


  /**
   * Count Type SubjectCountOutputType
   */

  export type SubjectCountOutputType = {
    scores: number
    teacherAssignments: number
  }

  export type SubjectCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    scores?: boolean | SubjectCountOutputTypeCountScoresArgs
    teacherAssignments?: boolean | SubjectCountOutputTypeCountTeacherAssignmentsArgs
  }

  // Custom InputTypes
  /**
   * SubjectCountOutputType without action
   */
  export type SubjectCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the SubjectCountOutputType
     */
    select?: SubjectCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * SubjectCountOutputType without action
   */
  export type SubjectCountOutputTypeCountScoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ScoreWhereInput
  }

  /**
   * SubjectCountOutputType without action
   */
  export type SubjectCountOutputTypeCountTeacherAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TeacherSubjectWhereInput
  }


  /**
   * Models
   */

  /**
   * Model School
   */

  export type AggregateSchool = {
    _count: SchoolCountAggregateOutputType | null
    _min: SchoolMinAggregateOutputType | null
    _max: SchoolMaxAggregateOutputType | null
  }

  export type SchoolMinAggregateOutputType = {
    id: string | null
    name: string | null
    subdomain: string | null
    logoUrl: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type SchoolMaxAggregateOutputType = {
    id: string | null
    name: string | null
    subdomain: string | null
    logoUrl: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type SchoolCountAggregateOutputType = {
    id: number
    name: number
    subdomain: number
    logoUrl: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type SchoolMinAggregateInputType = {
    id?: true
    name?: true
    subdomain?: true
    logoUrl?: true
    createdAt?: true
    updatedAt?: true
  }

  export type SchoolMaxAggregateInputType = {
    id?: true
    name?: true
    subdomain?: true
    logoUrl?: true
    createdAt?: true
    updatedAt?: true
  }

  export type SchoolCountAggregateInputType = {
    id?: true
    name?: true
    subdomain?: true
    logoUrl?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type SchoolAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which School to aggregate.
     */
    where?: SchoolWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Schools to fetch.
     */
    orderBy?: SchoolOrderByWithRelationInput | SchoolOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: SchoolWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Schools from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Schools.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Schools
    **/
    _count?: true | SchoolCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: SchoolMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: SchoolMaxAggregateInputType
  }

  export type GetSchoolAggregateType<T extends SchoolAggregateArgs> = {
        [P in keyof T & keyof AggregateSchool]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateSchool[P]>
      : GetScalarType<T[P], AggregateSchool[P]>
  }




  export type SchoolGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: SchoolWhereInput
    orderBy?: SchoolOrderByWithAggregationInput | SchoolOrderByWithAggregationInput[]
    by: SchoolScalarFieldEnum[] | SchoolScalarFieldEnum
    having?: SchoolScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: SchoolCountAggregateInputType | true
    _min?: SchoolMinAggregateInputType
    _max?: SchoolMaxAggregateInputType
  }

  export type SchoolGroupByOutputType = {
    id: string
    name: string
    subdomain: string
    logoUrl: string | null
    createdAt: Date
    updatedAt: Date
    _count: SchoolCountAggregateOutputType | null
    _min: SchoolMinAggregateOutputType | null
    _max: SchoolMaxAggregateOutputType | null
  }

  type GetSchoolGroupByPayload<T extends SchoolGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<SchoolGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof SchoolGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], SchoolGroupByOutputType[P]>
            : GetScalarType<T[P], SchoolGroupByOutputType[P]>
        }
      >
    >


  export type SchoolSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    subdomain?: boolean
    logoUrl?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    sessions?: boolean | School$sessionsArgs<ExtArgs>
    terms?: boolean | School$termsArgs<ExtArgs>
    classes?: boolean | School$classesArgs<ExtArgs>
    users?: boolean | School$usersArgs<ExtArgs>
    _count?: boolean | SchoolCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["school"]>

  export type SchoolSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    subdomain?: boolean
    logoUrl?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["school"]>

  export type SchoolSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    subdomain?: boolean
    logoUrl?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["school"]>

  export type SchoolSelectScalar = {
    id?: boolean
    name?: boolean
    subdomain?: boolean
    logoUrl?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type SchoolOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "name" | "subdomain" | "logoUrl" | "createdAt" | "updatedAt", ExtArgs["result"]["school"]>
  export type SchoolInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    sessions?: boolean | School$sessionsArgs<ExtArgs>
    terms?: boolean | School$termsArgs<ExtArgs>
    classes?: boolean | School$classesArgs<ExtArgs>
    users?: boolean | School$usersArgs<ExtArgs>
    _count?: boolean | SchoolCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type SchoolIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {}
  export type SchoolIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {}

  export type $SchoolPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "School"
    objects: {
      sessions: Prisma.$AcademicSessionPayload<ExtArgs>[]
      terms: Prisma.$AcademicTermPayload<ExtArgs>[]
      classes: Prisma.$ClassPayload<ExtArgs>[]
      users: Prisma.$UserPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      name: string
      subdomain: string
      logoUrl: string | null
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["school"]>
    composites: {}
  }

  type SchoolGetPayload<S extends boolean | null | undefined | SchoolDefaultArgs> = $Result.GetResult<Prisma.$SchoolPayload, S>

  type SchoolCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<SchoolFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: SchoolCountAggregateInputType | true
    }

  export interface SchoolDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['School'], meta: { name: 'School' } }
    /**
     * Find zero or one School that matches the filter.
     * @param {SchoolFindUniqueArgs} args - Arguments to find a School
     * @example
     * // Get one School
     * const school = await prisma.school.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends SchoolFindUniqueArgs>(args: SelectSubset<T, SchoolFindUniqueArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one School that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {SchoolFindUniqueOrThrowArgs} args - Arguments to find a School
     * @example
     * // Get one School
     * const school = await prisma.school.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends SchoolFindUniqueOrThrowArgs>(args: SelectSubset<T, SchoolFindUniqueOrThrowArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first School that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SchoolFindFirstArgs} args - Arguments to find a School
     * @example
     * // Get one School
     * const school = await prisma.school.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends SchoolFindFirstArgs>(args?: SelectSubset<T, SchoolFindFirstArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first School that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SchoolFindFirstOrThrowArgs} args - Arguments to find a School
     * @example
     * // Get one School
     * const school = await prisma.school.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends SchoolFindFirstOrThrowArgs>(args?: SelectSubset<T, SchoolFindFirstOrThrowArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Schools that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SchoolFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Schools
     * const schools = await prisma.school.findMany()
     * 
     * // Get first 10 Schools
     * const schools = await prisma.school.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const schoolWithIdOnly = await prisma.school.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends SchoolFindManyArgs>(args?: SelectSubset<T, SchoolFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a School.
     * @param {SchoolCreateArgs} args - Arguments to create a School.
     * @example
     * // Create one School
     * const School = await prisma.school.create({
     *   data: {
     *     // ... data to create a School
     *   }
     * })
     * 
     */
    create<T extends SchoolCreateArgs>(args: SelectSubset<T, SchoolCreateArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Schools.
     * @param {SchoolCreateManyArgs} args - Arguments to create many Schools.
     * @example
     * // Create many Schools
     * const school = await prisma.school.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends SchoolCreateManyArgs>(args?: SelectSubset<T, SchoolCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Schools and returns the data saved in the database.
     * @param {SchoolCreateManyAndReturnArgs} args - Arguments to create many Schools.
     * @example
     * // Create many Schools
     * const school = await prisma.school.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Schools and only return the `id`
     * const schoolWithIdOnly = await prisma.school.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends SchoolCreateManyAndReturnArgs>(args?: SelectSubset<T, SchoolCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a School.
     * @param {SchoolDeleteArgs} args - Arguments to delete one School.
     * @example
     * // Delete one School
     * const School = await prisma.school.delete({
     *   where: {
     *     // ... filter to delete one School
     *   }
     * })
     * 
     */
    delete<T extends SchoolDeleteArgs>(args: SelectSubset<T, SchoolDeleteArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one School.
     * @param {SchoolUpdateArgs} args - Arguments to update one School.
     * @example
     * // Update one School
     * const school = await prisma.school.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends SchoolUpdateArgs>(args: SelectSubset<T, SchoolUpdateArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Schools.
     * @param {SchoolDeleteManyArgs} args - Arguments to filter Schools to delete.
     * @example
     * // Delete a few Schools
     * const { count } = await prisma.school.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends SchoolDeleteManyArgs>(args?: SelectSubset<T, SchoolDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Schools.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SchoolUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Schools
     * const school = await prisma.school.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends SchoolUpdateManyArgs>(args: SelectSubset<T, SchoolUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Schools and returns the data updated in the database.
     * @param {SchoolUpdateManyAndReturnArgs} args - Arguments to update many Schools.
     * @example
     * // Update many Schools
     * const school = await prisma.school.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Schools and only return the `id`
     * const schoolWithIdOnly = await prisma.school.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends SchoolUpdateManyAndReturnArgs>(args: SelectSubset<T, SchoolUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one School.
     * @param {SchoolUpsertArgs} args - Arguments to update or create a School.
     * @example
     * // Update or create a School
     * const school = await prisma.school.upsert({
     *   create: {
     *     // ... data to create a School
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the School we want to update
     *   }
     * })
     */
    upsert<T extends SchoolUpsertArgs>(args: SelectSubset<T, SchoolUpsertArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Schools.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SchoolCountArgs} args - Arguments to filter Schools to count.
     * @example
     * // Count the number of Schools
     * const count = await prisma.school.count({
     *   where: {
     *     // ... the filter for the Schools we want to count
     *   }
     * })
    **/
    count<T extends SchoolCountArgs>(
      args?: Subset<T, SchoolCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], SchoolCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a School.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SchoolAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends SchoolAggregateArgs>(args: Subset<T, SchoolAggregateArgs>): Prisma.PrismaPromise<GetSchoolAggregateType<T>>

    /**
     * Group by School.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SchoolGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends SchoolGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: SchoolGroupByArgs['orderBy'] }
        : { orderBy?: SchoolGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, SchoolGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetSchoolGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the School model
   */
  readonly fields: SchoolFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for School.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__SchoolClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    sessions<T extends School$sessionsArgs<ExtArgs> = {}>(args?: Subset<T, School$sessionsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    terms<T extends School$termsArgs<ExtArgs> = {}>(args?: Subset<T, School$termsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    classes<T extends School$classesArgs<ExtArgs> = {}>(args?: Subset<T, School$classesArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    users<T extends School$usersArgs<ExtArgs> = {}>(args?: Subset<T, School$usersArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the School model
   */
  interface SchoolFieldRefs {
    readonly id: FieldRef<"School", 'String'>
    readonly name: FieldRef<"School", 'String'>
    readonly subdomain: FieldRef<"School", 'String'>
    readonly logoUrl: FieldRef<"School", 'String'>
    readonly createdAt: FieldRef<"School", 'DateTime'>
    readonly updatedAt: FieldRef<"School", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * School findUnique
   */
  export type SchoolFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * Filter, which School to fetch.
     */
    where: SchoolWhereUniqueInput
  }

  /**
   * School findUniqueOrThrow
   */
  export type SchoolFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * Filter, which School to fetch.
     */
    where: SchoolWhereUniqueInput
  }

  /**
   * School findFirst
   */
  export type SchoolFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * Filter, which School to fetch.
     */
    where?: SchoolWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Schools to fetch.
     */
    orderBy?: SchoolOrderByWithRelationInput | SchoolOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Schools.
     */
    cursor?: SchoolWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Schools from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Schools.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Schools.
     */
    distinct?: SchoolScalarFieldEnum | SchoolScalarFieldEnum[]
  }

  /**
   * School findFirstOrThrow
   */
  export type SchoolFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * Filter, which School to fetch.
     */
    where?: SchoolWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Schools to fetch.
     */
    orderBy?: SchoolOrderByWithRelationInput | SchoolOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Schools.
     */
    cursor?: SchoolWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Schools from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Schools.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Schools.
     */
    distinct?: SchoolScalarFieldEnum | SchoolScalarFieldEnum[]
  }

  /**
   * School findMany
   */
  export type SchoolFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * Filter, which Schools to fetch.
     */
    where?: SchoolWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Schools to fetch.
     */
    orderBy?: SchoolOrderByWithRelationInput | SchoolOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Schools.
     */
    cursor?: SchoolWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Schools from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Schools.
     */
    skip?: number
    distinct?: SchoolScalarFieldEnum | SchoolScalarFieldEnum[]
  }

  /**
   * School create
   */
  export type SchoolCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * The data needed to create a School.
     */
    data: XOR<SchoolCreateInput, SchoolUncheckedCreateInput>
  }

  /**
   * School createMany
   */
  export type SchoolCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Schools.
     */
    data: SchoolCreateManyInput | SchoolCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * School createManyAndReturn
   */
  export type SchoolCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * The data used to create many Schools.
     */
    data: SchoolCreateManyInput | SchoolCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * School update
   */
  export type SchoolUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * The data needed to update a School.
     */
    data: XOR<SchoolUpdateInput, SchoolUncheckedUpdateInput>
    /**
     * Choose, which School to update.
     */
    where: SchoolWhereUniqueInput
  }

  /**
   * School updateMany
   */
  export type SchoolUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Schools.
     */
    data: XOR<SchoolUpdateManyMutationInput, SchoolUncheckedUpdateManyInput>
    /**
     * Filter which Schools to update
     */
    where?: SchoolWhereInput
    /**
     * Limit how many Schools to update.
     */
    limit?: number
  }

  /**
   * School updateManyAndReturn
   */
  export type SchoolUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * The data used to update Schools.
     */
    data: XOR<SchoolUpdateManyMutationInput, SchoolUncheckedUpdateManyInput>
    /**
     * Filter which Schools to update
     */
    where?: SchoolWhereInput
    /**
     * Limit how many Schools to update.
     */
    limit?: number
  }

  /**
   * School upsert
   */
  export type SchoolUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * The filter to search for the School to update in case it exists.
     */
    where: SchoolWhereUniqueInput
    /**
     * In case the School found by the `where` argument doesn't exist, create a new School with this data.
     */
    create: XOR<SchoolCreateInput, SchoolUncheckedCreateInput>
    /**
     * In case the School was found with the provided `where` argument, update it with this data.
     */
    update: XOR<SchoolUpdateInput, SchoolUncheckedUpdateInput>
  }

  /**
   * School delete
   */
  export type SchoolDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    /**
     * Filter which School to delete.
     */
    where: SchoolWhereUniqueInput
  }

  /**
   * School deleteMany
   */
  export type SchoolDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Schools to delete
     */
    where?: SchoolWhereInput
    /**
     * Limit how many Schools to delete.
     */
    limit?: number
  }

  /**
   * School.sessions
   */
  export type School$sessionsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    where?: AcademicSessionWhereInput
    orderBy?: AcademicSessionOrderByWithRelationInput | AcademicSessionOrderByWithRelationInput[]
    cursor?: AcademicSessionWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AcademicSessionScalarFieldEnum | AcademicSessionScalarFieldEnum[]
  }

  /**
   * School.terms
   */
  export type School$termsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    where?: AcademicTermWhereInput
    orderBy?: AcademicTermOrderByWithRelationInput | AcademicTermOrderByWithRelationInput[]
    cursor?: AcademicTermWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AcademicTermScalarFieldEnum | AcademicTermScalarFieldEnum[]
  }

  /**
   * School.classes
   */
  export type School$classesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    where?: ClassWhereInput
    orderBy?: ClassOrderByWithRelationInput | ClassOrderByWithRelationInput[]
    cursor?: ClassWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ClassScalarFieldEnum | ClassScalarFieldEnum[]
  }

  /**
   * School.users
   */
  export type School$usersArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    where?: UserWhereInput
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    cursor?: UserWhereUniqueInput
    take?: number
    skip?: number
    distinct?: UserScalarFieldEnum | UserScalarFieldEnum[]
  }

  /**
   * School without action
   */
  export type SchoolDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
  }


  /**
   * Model User
   */

  export type AggregateUser = {
    _count: UserCountAggregateOutputType | null
    _min: UserMinAggregateOutputType | null
    _max: UserMaxAggregateOutputType | null
  }

  export type UserMinAggregateOutputType = {
    id: string | null
    name: string | null
    email: string | null
    hashedPassword: string | null
    role: $Enums.Role | null
    schoolId: string | null
    mustChangePassword: boolean | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type UserMaxAggregateOutputType = {
    id: string | null
    name: string | null
    email: string | null
    hashedPassword: string | null
    role: $Enums.Role | null
    schoolId: string | null
    mustChangePassword: boolean | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type UserCountAggregateOutputType = {
    id: number
    name: number
    email: number
    hashedPassword: number
    role: number
    schoolId: number
    mustChangePassword: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type UserMinAggregateInputType = {
    id?: true
    name?: true
    email?: true
    hashedPassword?: true
    role?: true
    schoolId?: true
    mustChangePassword?: true
    createdAt?: true
    updatedAt?: true
  }

  export type UserMaxAggregateInputType = {
    id?: true
    name?: true
    email?: true
    hashedPassword?: true
    role?: true
    schoolId?: true
    mustChangePassword?: true
    createdAt?: true
    updatedAt?: true
  }

  export type UserCountAggregateInputType = {
    id?: true
    name?: true
    email?: true
    hashedPassword?: true
    role?: true
    schoolId?: true
    mustChangePassword?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type UserAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which User to aggregate.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Users
    **/
    _count?: true | UserCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: UserMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: UserMaxAggregateInputType
  }

  export type GetUserAggregateType<T extends UserAggregateArgs> = {
        [P in keyof T & keyof AggregateUser]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateUser[P]>
      : GetScalarType<T[P], AggregateUser[P]>
  }




  export type UserGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: UserWhereInput
    orderBy?: UserOrderByWithAggregationInput | UserOrderByWithAggregationInput[]
    by: UserScalarFieldEnum[] | UserScalarFieldEnum
    having?: UserScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: UserCountAggregateInputType | true
    _min?: UserMinAggregateInputType
    _max?: UserMaxAggregateInputType
  }

  export type UserGroupByOutputType = {
    id: string
    name: string
    email: string
    hashedPassword: string
    role: $Enums.Role
    schoolId: string | null
    mustChangePassword: boolean
    createdAt: Date
    updatedAt: Date
    _count: UserCountAggregateOutputType | null
    _min: UserMinAggregateOutputType | null
    _max: UserMaxAggregateOutputType | null
  }

  type GetUserGroupByPayload<T extends UserGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<UserGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof UserGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], UserGroupByOutputType[P]>
            : GetScalarType<T[P], UserGroupByOutputType[P]>
        }
      >
    >


  export type UserSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    email?: boolean
    hashedPassword?: boolean
    role?: boolean
    schoolId?: boolean
    mustChangePassword?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    studentProfile?: boolean | User$studentProfileArgs<ExtArgs>
    teacherProfile?: boolean | User$teacherProfileArgs<ExtArgs>
    school?: boolean | User$schoolArgs<ExtArgs>
  }, ExtArgs["result"]["user"]>

  export type UserSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    email?: boolean
    hashedPassword?: boolean
    role?: boolean
    schoolId?: boolean
    mustChangePassword?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | User$schoolArgs<ExtArgs>
  }, ExtArgs["result"]["user"]>

  export type UserSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    email?: boolean
    hashedPassword?: boolean
    role?: boolean
    schoolId?: boolean
    mustChangePassword?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | User$schoolArgs<ExtArgs>
  }, ExtArgs["result"]["user"]>

  export type UserSelectScalar = {
    id?: boolean
    name?: boolean
    email?: boolean
    hashedPassword?: boolean
    role?: boolean
    schoolId?: boolean
    mustChangePassword?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type UserOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "name" | "email" | "hashedPassword" | "role" | "schoolId" | "mustChangePassword" | "createdAt" | "updatedAt", ExtArgs["result"]["user"]>
  export type UserInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    studentProfile?: boolean | User$studentProfileArgs<ExtArgs>
    teacherProfile?: boolean | User$teacherProfileArgs<ExtArgs>
    school?: boolean | User$schoolArgs<ExtArgs>
  }
  export type UserIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | User$schoolArgs<ExtArgs>
  }
  export type UserIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | User$schoolArgs<ExtArgs>
  }

  export type $UserPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "User"
    objects: {
      studentProfile: Prisma.$StudentProfilePayload<ExtArgs> | null
      teacherProfile: Prisma.$TeacherProfilePayload<ExtArgs> | null
      school: Prisma.$SchoolPayload<ExtArgs> | null
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      name: string
      email: string
      hashedPassword: string
      role: $Enums.Role
      schoolId: string | null
      mustChangePassword: boolean
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["user"]>
    composites: {}
  }

  type UserGetPayload<S extends boolean | null | undefined | UserDefaultArgs> = $Result.GetResult<Prisma.$UserPayload, S>

  type UserCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<UserFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: UserCountAggregateInputType | true
    }

  export interface UserDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['User'], meta: { name: 'User' } }
    /**
     * Find zero or one User that matches the filter.
     * @param {UserFindUniqueArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends UserFindUniqueArgs>(args: SelectSubset<T, UserFindUniqueArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one User that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {UserFindUniqueOrThrowArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends UserFindUniqueOrThrowArgs>(args: SelectSubset<T, UserFindUniqueOrThrowArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first User that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserFindFirstArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends UserFindFirstArgs>(args?: SelectSubset<T, UserFindFirstArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first User that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserFindFirstOrThrowArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends UserFindFirstOrThrowArgs>(args?: SelectSubset<T, UserFindFirstOrThrowArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Users that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Users
     * const users = await prisma.user.findMany()
     * 
     * // Get first 10 Users
     * const users = await prisma.user.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const userWithIdOnly = await prisma.user.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends UserFindManyArgs>(args?: SelectSubset<T, UserFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a User.
     * @param {UserCreateArgs} args - Arguments to create a User.
     * @example
     * // Create one User
     * const User = await prisma.user.create({
     *   data: {
     *     // ... data to create a User
     *   }
     * })
     * 
     */
    create<T extends UserCreateArgs>(args: SelectSubset<T, UserCreateArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Users.
     * @param {UserCreateManyArgs} args - Arguments to create many Users.
     * @example
     * // Create many Users
     * const user = await prisma.user.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends UserCreateManyArgs>(args?: SelectSubset<T, UserCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Users and returns the data saved in the database.
     * @param {UserCreateManyAndReturnArgs} args - Arguments to create many Users.
     * @example
     * // Create many Users
     * const user = await prisma.user.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Users and only return the `id`
     * const userWithIdOnly = await prisma.user.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends UserCreateManyAndReturnArgs>(args?: SelectSubset<T, UserCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a User.
     * @param {UserDeleteArgs} args - Arguments to delete one User.
     * @example
     * // Delete one User
     * const User = await prisma.user.delete({
     *   where: {
     *     // ... filter to delete one User
     *   }
     * })
     * 
     */
    delete<T extends UserDeleteArgs>(args: SelectSubset<T, UserDeleteArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one User.
     * @param {UserUpdateArgs} args - Arguments to update one User.
     * @example
     * // Update one User
     * const user = await prisma.user.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends UserUpdateArgs>(args: SelectSubset<T, UserUpdateArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Users.
     * @param {UserDeleteManyArgs} args - Arguments to filter Users to delete.
     * @example
     * // Delete a few Users
     * const { count } = await prisma.user.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends UserDeleteManyArgs>(args?: SelectSubset<T, UserDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Users.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Users
     * const user = await prisma.user.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends UserUpdateManyArgs>(args: SelectSubset<T, UserUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Users and returns the data updated in the database.
     * @param {UserUpdateManyAndReturnArgs} args - Arguments to update many Users.
     * @example
     * // Update many Users
     * const user = await prisma.user.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Users and only return the `id`
     * const userWithIdOnly = await prisma.user.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends UserUpdateManyAndReturnArgs>(args: SelectSubset<T, UserUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one User.
     * @param {UserUpsertArgs} args - Arguments to update or create a User.
     * @example
     * // Update or create a User
     * const user = await prisma.user.upsert({
     *   create: {
     *     // ... data to create a User
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the User we want to update
     *   }
     * })
     */
    upsert<T extends UserUpsertArgs>(args: SelectSubset<T, UserUpsertArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Users.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserCountArgs} args - Arguments to filter Users to count.
     * @example
     * // Count the number of Users
     * const count = await prisma.user.count({
     *   where: {
     *     // ... the filter for the Users we want to count
     *   }
     * })
    **/
    count<T extends UserCountArgs>(
      args?: Subset<T, UserCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], UserCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a User.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends UserAggregateArgs>(args: Subset<T, UserAggregateArgs>): Prisma.PrismaPromise<GetUserAggregateType<T>>

    /**
     * Group by User.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends UserGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: UserGroupByArgs['orderBy'] }
        : { orderBy?: UserGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, UserGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetUserGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the User model
   */
  readonly fields: UserFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for User.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__UserClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    studentProfile<T extends User$studentProfileArgs<ExtArgs> = {}>(args?: Subset<T, User$studentProfileArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    teacherProfile<T extends User$teacherProfileArgs<ExtArgs> = {}>(args?: Subset<T, User$teacherProfileArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    school<T extends User$schoolArgs<ExtArgs> = {}>(args?: Subset<T, User$schoolArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the User model
   */
  interface UserFieldRefs {
    readonly id: FieldRef<"User", 'String'>
    readonly name: FieldRef<"User", 'String'>
    readonly email: FieldRef<"User", 'String'>
    readonly hashedPassword: FieldRef<"User", 'String'>
    readonly role: FieldRef<"User", 'Role'>
    readonly schoolId: FieldRef<"User", 'String'>
    readonly mustChangePassword: FieldRef<"User", 'Boolean'>
    readonly createdAt: FieldRef<"User", 'DateTime'>
    readonly updatedAt: FieldRef<"User", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * User findUnique
   */
  export type UserFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User findUniqueOrThrow
   */
  export type UserFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User findFirst
   */
  export type UserFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Users.
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Users.
     */
    distinct?: UserScalarFieldEnum | UserScalarFieldEnum[]
  }

  /**
   * User findFirstOrThrow
   */
  export type UserFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Users.
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Users.
     */
    distinct?: UserScalarFieldEnum | UserScalarFieldEnum[]
  }

  /**
   * User findMany
   */
  export type UserFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which Users to fetch.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Users.
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    distinct?: UserScalarFieldEnum | UserScalarFieldEnum[]
  }

  /**
   * User create
   */
  export type UserCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * The data needed to create a User.
     */
    data: XOR<UserCreateInput, UserUncheckedCreateInput>
  }

  /**
   * User createMany
   */
  export type UserCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Users.
     */
    data: UserCreateManyInput | UserCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * User createManyAndReturn
   */
  export type UserCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * The data used to create many Users.
     */
    data: UserCreateManyInput | UserCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * User update
   */
  export type UserUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * The data needed to update a User.
     */
    data: XOR<UserUpdateInput, UserUncheckedUpdateInput>
    /**
     * Choose, which User to update.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User updateMany
   */
  export type UserUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Users.
     */
    data: XOR<UserUpdateManyMutationInput, UserUncheckedUpdateManyInput>
    /**
     * Filter which Users to update
     */
    where?: UserWhereInput
    /**
     * Limit how many Users to update.
     */
    limit?: number
  }

  /**
   * User updateManyAndReturn
   */
  export type UserUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * The data used to update Users.
     */
    data: XOR<UserUpdateManyMutationInput, UserUncheckedUpdateManyInput>
    /**
     * Filter which Users to update
     */
    where?: UserWhereInput
    /**
     * Limit how many Users to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * User upsert
   */
  export type UserUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * The filter to search for the User to update in case it exists.
     */
    where: UserWhereUniqueInput
    /**
     * In case the User found by the `where` argument doesn't exist, create a new User with this data.
     */
    create: XOR<UserCreateInput, UserUncheckedCreateInput>
    /**
     * In case the User was found with the provided `where` argument, update it with this data.
     */
    update: XOR<UserUpdateInput, UserUncheckedUpdateInput>
  }

  /**
   * User delete
   */
  export type UserDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter which User to delete.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User deleteMany
   */
  export type UserDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Users to delete
     */
    where?: UserWhereInput
    /**
     * Limit how many Users to delete.
     */
    limit?: number
  }

  /**
   * User.studentProfile
   */
  export type User$studentProfileArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    where?: StudentProfileWhereInput
  }

  /**
   * User.teacherProfile
   */
  export type User$teacherProfileArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    where?: TeacherProfileWhereInput
  }

  /**
   * User.school
   */
  export type User$schoolArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the School
     */
    select?: SchoolSelect<ExtArgs> | null
    /**
     * Omit specific fields from the School
     */
    omit?: SchoolOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SchoolInclude<ExtArgs> | null
    where?: SchoolWhereInput
  }

  /**
   * User without action
   */
  export type UserDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
  }


  /**
   * Model TeacherProfile
   */

  export type AggregateTeacherProfile = {
    _count: TeacherProfileCountAggregateOutputType | null
    _min: TeacherProfileMinAggregateOutputType | null
    _max: TeacherProfileMaxAggregateOutputType | null
  }

  export type TeacherProfileMinAggregateOutputType = {
    id: string | null
    userId: string | null
    firstName: string | null
    lastName: string | null
    phone: string | null
    gender: string | null
    address: string | null
  }

  export type TeacherProfileMaxAggregateOutputType = {
    id: string | null
    userId: string | null
    firstName: string | null
    lastName: string | null
    phone: string | null
    gender: string | null
    address: string | null
  }

  export type TeacherProfileCountAggregateOutputType = {
    id: number
    userId: number
    firstName: number
    lastName: number
    phone: number
    gender: number
    address: number
    _all: number
  }


  export type TeacherProfileMinAggregateInputType = {
    id?: true
    userId?: true
    firstName?: true
    lastName?: true
    phone?: true
    gender?: true
    address?: true
  }

  export type TeacherProfileMaxAggregateInputType = {
    id?: true
    userId?: true
    firstName?: true
    lastName?: true
    phone?: true
    gender?: true
    address?: true
  }

  export type TeacherProfileCountAggregateInputType = {
    id?: true
    userId?: true
    firstName?: true
    lastName?: true
    phone?: true
    gender?: true
    address?: true
    _all?: true
  }

  export type TeacherProfileAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TeacherProfile to aggregate.
     */
    where?: TeacherProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherProfiles to fetch.
     */
    orderBy?: TeacherProfileOrderByWithRelationInput | TeacherProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: TeacherProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherProfiles.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned TeacherProfiles
    **/
    _count?: true | TeacherProfileCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: TeacherProfileMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: TeacherProfileMaxAggregateInputType
  }

  export type GetTeacherProfileAggregateType<T extends TeacherProfileAggregateArgs> = {
        [P in keyof T & keyof AggregateTeacherProfile]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateTeacherProfile[P]>
      : GetScalarType<T[P], AggregateTeacherProfile[P]>
  }




  export type TeacherProfileGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TeacherProfileWhereInput
    orderBy?: TeacherProfileOrderByWithAggregationInput | TeacherProfileOrderByWithAggregationInput[]
    by: TeacherProfileScalarFieldEnum[] | TeacherProfileScalarFieldEnum
    having?: TeacherProfileScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: TeacherProfileCountAggregateInputType | true
    _min?: TeacherProfileMinAggregateInputType
    _max?: TeacherProfileMaxAggregateInputType
  }

  export type TeacherProfileGroupByOutputType = {
    id: string
    userId: string
    firstName: string
    lastName: string
    phone: string
    gender: string | null
    address: string | null
    _count: TeacherProfileCountAggregateOutputType | null
    _min: TeacherProfileMinAggregateOutputType | null
    _max: TeacherProfileMaxAggregateOutputType | null
  }

  type GetTeacherProfileGroupByPayload<T extends TeacherProfileGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<TeacherProfileGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof TeacherProfileGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], TeacherProfileGroupByOutputType[P]>
            : GetScalarType<T[P], TeacherProfileGroupByOutputType[P]>
        }
      >
    >


  export type TeacherProfileSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    firstName?: boolean
    lastName?: boolean
    phone?: boolean
    gender?: boolean
    address?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
    subjectAssignments?: boolean | TeacherProfile$subjectAssignmentsArgs<ExtArgs>
    classTeacherRoles?: boolean | TeacherProfile$classTeacherRolesArgs<ExtArgs>
    _count?: boolean | TeacherProfileCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["teacherProfile"]>

  export type TeacherProfileSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    firstName?: boolean
    lastName?: boolean
    phone?: boolean
    gender?: boolean
    address?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["teacherProfile"]>

  export type TeacherProfileSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    firstName?: boolean
    lastName?: boolean
    phone?: boolean
    gender?: boolean
    address?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["teacherProfile"]>

  export type TeacherProfileSelectScalar = {
    id?: boolean
    userId?: boolean
    firstName?: boolean
    lastName?: boolean
    phone?: boolean
    gender?: boolean
    address?: boolean
  }

  export type TeacherProfileOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "userId" | "firstName" | "lastName" | "phone" | "gender" | "address", ExtArgs["result"]["teacherProfile"]>
  export type TeacherProfileInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
    subjectAssignments?: boolean | TeacherProfile$subjectAssignmentsArgs<ExtArgs>
    classTeacherRoles?: boolean | TeacherProfile$classTeacherRolesArgs<ExtArgs>
    _count?: boolean | TeacherProfileCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type TeacherProfileIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type TeacherProfileIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }

  export type $TeacherProfilePayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "TeacherProfile"
    objects: {
      user: Prisma.$UserPayload<ExtArgs>
      subjectAssignments: Prisma.$TeacherSubjectPayload<ExtArgs>[]
      classTeacherRoles: Prisma.$ClassTeacherPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      userId: string
      firstName: string
      lastName: string
      phone: string
      gender: string | null
      address: string | null
    }, ExtArgs["result"]["teacherProfile"]>
    composites: {}
  }

  type TeacherProfileGetPayload<S extends boolean | null | undefined | TeacherProfileDefaultArgs> = $Result.GetResult<Prisma.$TeacherProfilePayload, S>

  type TeacherProfileCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<TeacherProfileFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: TeacherProfileCountAggregateInputType | true
    }

  export interface TeacherProfileDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['TeacherProfile'], meta: { name: 'TeacherProfile' } }
    /**
     * Find zero or one TeacherProfile that matches the filter.
     * @param {TeacherProfileFindUniqueArgs} args - Arguments to find a TeacherProfile
     * @example
     * // Get one TeacherProfile
     * const teacherProfile = await prisma.teacherProfile.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends TeacherProfileFindUniqueArgs>(args: SelectSubset<T, TeacherProfileFindUniqueArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one TeacherProfile that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {TeacherProfileFindUniqueOrThrowArgs} args - Arguments to find a TeacherProfile
     * @example
     * // Get one TeacherProfile
     * const teacherProfile = await prisma.teacherProfile.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends TeacherProfileFindUniqueOrThrowArgs>(args: SelectSubset<T, TeacherProfileFindUniqueOrThrowArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TeacherProfile that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherProfileFindFirstArgs} args - Arguments to find a TeacherProfile
     * @example
     * // Get one TeacherProfile
     * const teacherProfile = await prisma.teacherProfile.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends TeacherProfileFindFirstArgs>(args?: SelectSubset<T, TeacherProfileFindFirstArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TeacherProfile that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherProfileFindFirstOrThrowArgs} args - Arguments to find a TeacherProfile
     * @example
     * // Get one TeacherProfile
     * const teacherProfile = await prisma.teacherProfile.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends TeacherProfileFindFirstOrThrowArgs>(args?: SelectSubset<T, TeacherProfileFindFirstOrThrowArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more TeacherProfiles that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherProfileFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all TeacherProfiles
     * const teacherProfiles = await prisma.teacherProfile.findMany()
     * 
     * // Get first 10 TeacherProfiles
     * const teacherProfiles = await prisma.teacherProfile.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const teacherProfileWithIdOnly = await prisma.teacherProfile.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends TeacherProfileFindManyArgs>(args?: SelectSubset<T, TeacherProfileFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a TeacherProfile.
     * @param {TeacherProfileCreateArgs} args - Arguments to create a TeacherProfile.
     * @example
     * // Create one TeacherProfile
     * const TeacherProfile = await prisma.teacherProfile.create({
     *   data: {
     *     // ... data to create a TeacherProfile
     *   }
     * })
     * 
     */
    create<T extends TeacherProfileCreateArgs>(args: SelectSubset<T, TeacherProfileCreateArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many TeacherProfiles.
     * @param {TeacherProfileCreateManyArgs} args - Arguments to create many TeacherProfiles.
     * @example
     * // Create many TeacherProfiles
     * const teacherProfile = await prisma.teacherProfile.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends TeacherProfileCreateManyArgs>(args?: SelectSubset<T, TeacherProfileCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many TeacherProfiles and returns the data saved in the database.
     * @param {TeacherProfileCreateManyAndReturnArgs} args - Arguments to create many TeacherProfiles.
     * @example
     * // Create many TeacherProfiles
     * const teacherProfile = await prisma.teacherProfile.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many TeacherProfiles and only return the `id`
     * const teacherProfileWithIdOnly = await prisma.teacherProfile.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends TeacherProfileCreateManyAndReturnArgs>(args?: SelectSubset<T, TeacherProfileCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a TeacherProfile.
     * @param {TeacherProfileDeleteArgs} args - Arguments to delete one TeacherProfile.
     * @example
     * // Delete one TeacherProfile
     * const TeacherProfile = await prisma.teacherProfile.delete({
     *   where: {
     *     // ... filter to delete one TeacherProfile
     *   }
     * })
     * 
     */
    delete<T extends TeacherProfileDeleteArgs>(args: SelectSubset<T, TeacherProfileDeleteArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one TeacherProfile.
     * @param {TeacherProfileUpdateArgs} args - Arguments to update one TeacherProfile.
     * @example
     * // Update one TeacherProfile
     * const teacherProfile = await prisma.teacherProfile.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends TeacherProfileUpdateArgs>(args: SelectSubset<T, TeacherProfileUpdateArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more TeacherProfiles.
     * @param {TeacherProfileDeleteManyArgs} args - Arguments to filter TeacherProfiles to delete.
     * @example
     * // Delete a few TeacherProfiles
     * const { count } = await prisma.teacherProfile.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends TeacherProfileDeleteManyArgs>(args?: SelectSubset<T, TeacherProfileDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TeacherProfiles.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherProfileUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many TeacherProfiles
     * const teacherProfile = await prisma.teacherProfile.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends TeacherProfileUpdateManyArgs>(args: SelectSubset<T, TeacherProfileUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TeacherProfiles and returns the data updated in the database.
     * @param {TeacherProfileUpdateManyAndReturnArgs} args - Arguments to update many TeacherProfiles.
     * @example
     * // Update many TeacherProfiles
     * const teacherProfile = await prisma.teacherProfile.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more TeacherProfiles and only return the `id`
     * const teacherProfileWithIdOnly = await prisma.teacherProfile.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends TeacherProfileUpdateManyAndReturnArgs>(args: SelectSubset<T, TeacherProfileUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one TeacherProfile.
     * @param {TeacherProfileUpsertArgs} args - Arguments to update or create a TeacherProfile.
     * @example
     * // Update or create a TeacherProfile
     * const teacherProfile = await prisma.teacherProfile.upsert({
     *   create: {
     *     // ... data to create a TeacherProfile
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the TeacherProfile we want to update
     *   }
     * })
     */
    upsert<T extends TeacherProfileUpsertArgs>(args: SelectSubset<T, TeacherProfileUpsertArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of TeacherProfiles.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherProfileCountArgs} args - Arguments to filter TeacherProfiles to count.
     * @example
     * // Count the number of TeacherProfiles
     * const count = await prisma.teacherProfile.count({
     *   where: {
     *     // ... the filter for the TeacherProfiles we want to count
     *   }
     * })
    **/
    count<T extends TeacherProfileCountArgs>(
      args?: Subset<T, TeacherProfileCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], TeacherProfileCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a TeacherProfile.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherProfileAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends TeacherProfileAggregateArgs>(args: Subset<T, TeacherProfileAggregateArgs>): Prisma.PrismaPromise<GetTeacherProfileAggregateType<T>>

    /**
     * Group by TeacherProfile.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherProfileGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends TeacherProfileGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: TeacherProfileGroupByArgs['orderBy'] }
        : { orderBy?: TeacherProfileGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, TeacherProfileGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetTeacherProfileGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the TeacherProfile model
   */
  readonly fields: TeacherProfileFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for TeacherProfile.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__TeacherProfileClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    user<T extends UserDefaultArgs<ExtArgs> = {}>(args?: Subset<T, UserDefaultArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    subjectAssignments<T extends TeacherProfile$subjectAssignmentsArgs<ExtArgs> = {}>(args?: Subset<T, TeacherProfile$subjectAssignmentsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    classTeacherRoles<T extends TeacherProfile$classTeacherRolesArgs<ExtArgs> = {}>(args?: Subset<T, TeacherProfile$classTeacherRolesArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the TeacherProfile model
   */
  interface TeacherProfileFieldRefs {
    readonly id: FieldRef<"TeacherProfile", 'String'>
    readonly userId: FieldRef<"TeacherProfile", 'String'>
    readonly firstName: FieldRef<"TeacherProfile", 'String'>
    readonly lastName: FieldRef<"TeacherProfile", 'String'>
    readonly phone: FieldRef<"TeacherProfile", 'String'>
    readonly gender: FieldRef<"TeacherProfile", 'String'>
    readonly address: FieldRef<"TeacherProfile", 'String'>
  }
    

  // Custom InputTypes
  /**
   * TeacherProfile findUnique
   */
  export type TeacherProfileFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * Filter, which TeacherProfile to fetch.
     */
    where: TeacherProfileWhereUniqueInput
  }

  /**
   * TeacherProfile findUniqueOrThrow
   */
  export type TeacherProfileFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * Filter, which TeacherProfile to fetch.
     */
    where: TeacherProfileWhereUniqueInput
  }

  /**
   * TeacherProfile findFirst
   */
  export type TeacherProfileFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * Filter, which TeacherProfile to fetch.
     */
    where?: TeacherProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherProfiles to fetch.
     */
    orderBy?: TeacherProfileOrderByWithRelationInput | TeacherProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TeacherProfiles.
     */
    cursor?: TeacherProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherProfiles.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TeacherProfiles.
     */
    distinct?: TeacherProfileScalarFieldEnum | TeacherProfileScalarFieldEnum[]
  }

  /**
   * TeacherProfile findFirstOrThrow
   */
  export type TeacherProfileFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * Filter, which TeacherProfile to fetch.
     */
    where?: TeacherProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherProfiles to fetch.
     */
    orderBy?: TeacherProfileOrderByWithRelationInput | TeacherProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TeacherProfiles.
     */
    cursor?: TeacherProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherProfiles.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TeacherProfiles.
     */
    distinct?: TeacherProfileScalarFieldEnum | TeacherProfileScalarFieldEnum[]
  }

  /**
   * TeacherProfile findMany
   */
  export type TeacherProfileFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * Filter, which TeacherProfiles to fetch.
     */
    where?: TeacherProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherProfiles to fetch.
     */
    orderBy?: TeacherProfileOrderByWithRelationInput | TeacherProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing TeacherProfiles.
     */
    cursor?: TeacherProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherProfiles.
     */
    skip?: number
    distinct?: TeacherProfileScalarFieldEnum | TeacherProfileScalarFieldEnum[]
  }

  /**
   * TeacherProfile create
   */
  export type TeacherProfileCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * The data needed to create a TeacherProfile.
     */
    data: XOR<TeacherProfileCreateInput, TeacherProfileUncheckedCreateInput>
  }

  /**
   * TeacherProfile createMany
   */
  export type TeacherProfileCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many TeacherProfiles.
     */
    data: TeacherProfileCreateManyInput | TeacherProfileCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * TeacherProfile createManyAndReturn
   */
  export type TeacherProfileCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * The data used to create many TeacherProfiles.
     */
    data: TeacherProfileCreateManyInput | TeacherProfileCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * TeacherProfile update
   */
  export type TeacherProfileUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * The data needed to update a TeacherProfile.
     */
    data: XOR<TeacherProfileUpdateInput, TeacherProfileUncheckedUpdateInput>
    /**
     * Choose, which TeacherProfile to update.
     */
    where: TeacherProfileWhereUniqueInput
  }

  /**
   * TeacherProfile updateMany
   */
  export type TeacherProfileUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update TeacherProfiles.
     */
    data: XOR<TeacherProfileUpdateManyMutationInput, TeacherProfileUncheckedUpdateManyInput>
    /**
     * Filter which TeacherProfiles to update
     */
    where?: TeacherProfileWhereInput
    /**
     * Limit how many TeacherProfiles to update.
     */
    limit?: number
  }

  /**
   * TeacherProfile updateManyAndReturn
   */
  export type TeacherProfileUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * The data used to update TeacherProfiles.
     */
    data: XOR<TeacherProfileUpdateManyMutationInput, TeacherProfileUncheckedUpdateManyInput>
    /**
     * Filter which TeacherProfiles to update
     */
    where?: TeacherProfileWhereInput
    /**
     * Limit how many TeacherProfiles to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * TeacherProfile upsert
   */
  export type TeacherProfileUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * The filter to search for the TeacherProfile to update in case it exists.
     */
    where: TeacherProfileWhereUniqueInput
    /**
     * In case the TeacherProfile found by the `where` argument doesn't exist, create a new TeacherProfile with this data.
     */
    create: XOR<TeacherProfileCreateInput, TeacherProfileUncheckedCreateInput>
    /**
     * In case the TeacherProfile was found with the provided `where` argument, update it with this data.
     */
    update: XOR<TeacherProfileUpdateInput, TeacherProfileUncheckedUpdateInput>
  }

  /**
   * TeacherProfile delete
   */
  export type TeacherProfileDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
    /**
     * Filter which TeacherProfile to delete.
     */
    where: TeacherProfileWhereUniqueInput
  }

  /**
   * TeacherProfile deleteMany
   */
  export type TeacherProfileDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TeacherProfiles to delete
     */
    where?: TeacherProfileWhereInput
    /**
     * Limit how many TeacherProfiles to delete.
     */
    limit?: number
  }

  /**
   * TeacherProfile.subjectAssignments
   */
  export type TeacherProfile$subjectAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    where?: TeacherSubjectWhereInput
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    cursor?: TeacherSubjectWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TeacherSubjectScalarFieldEnum | TeacherSubjectScalarFieldEnum[]
  }

  /**
   * TeacherProfile.classTeacherRoles
   */
  export type TeacherProfile$classTeacherRolesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    where?: ClassTeacherWhereInput
    orderBy?: ClassTeacherOrderByWithRelationInput | ClassTeacherOrderByWithRelationInput[]
    cursor?: ClassTeacherWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ClassTeacherScalarFieldEnum | ClassTeacherScalarFieldEnum[]
  }

  /**
   * TeacherProfile without action
   */
  export type TeacherProfileDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherProfile
     */
    select?: TeacherProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherProfile
     */
    omit?: TeacherProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherProfileInclude<ExtArgs> | null
  }


  /**
   * Model TeacherSubject
   */

  export type AggregateTeacherSubject = {
    _count: TeacherSubjectCountAggregateOutputType | null
    _min: TeacherSubjectMinAggregateOutputType | null
    _max: TeacherSubjectMaxAggregateOutputType | null
  }

  export type TeacherSubjectMinAggregateOutputType = {
    id: string | null
    teacherId: string | null
    subjectId: string | null
    classId: string | null
    classArmId: string | null
    createdAt: Date | null
  }

  export type TeacherSubjectMaxAggregateOutputType = {
    id: string | null
    teacherId: string | null
    subjectId: string | null
    classId: string | null
    classArmId: string | null
    createdAt: Date | null
  }

  export type TeacherSubjectCountAggregateOutputType = {
    id: number
    teacherId: number
    subjectId: number
    classId: number
    classArmId: number
    createdAt: number
    _all: number
  }


  export type TeacherSubjectMinAggregateInputType = {
    id?: true
    teacherId?: true
    subjectId?: true
    classId?: true
    classArmId?: true
    createdAt?: true
  }

  export type TeacherSubjectMaxAggregateInputType = {
    id?: true
    teacherId?: true
    subjectId?: true
    classId?: true
    classArmId?: true
    createdAt?: true
  }

  export type TeacherSubjectCountAggregateInputType = {
    id?: true
    teacherId?: true
    subjectId?: true
    classId?: true
    classArmId?: true
    createdAt?: true
    _all?: true
  }

  export type TeacherSubjectAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TeacherSubject to aggregate.
     */
    where?: TeacherSubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherSubjects to fetch.
     */
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: TeacherSubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherSubjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherSubjects.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned TeacherSubjects
    **/
    _count?: true | TeacherSubjectCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: TeacherSubjectMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: TeacherSubjectMaxAggregateInputType
  }

  export type GetTeacherSubjectAggregateType<T extends TeacherSubjectAggregateArgs> = {
        [P in keyof T & keyof AggregateTeacherSubject]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateTeacherSubject[P]>
      : GetScalarType<T[P], AggregateTeacherSubject[P]>
  }




  export type TeacherSubjectGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TeacherSubjectWhereInput
    orderBy?: TeacherSubjectOrderByWithAggregationInput | TeacherSubjectOrderByWithAggregationInput[]
    by: TeacherSubjectScalarFieldEnum[] | TeacherSubjectScalarFieldEnum
    having?: TeacherSubjectScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: TeacherSubjectCountAggregateInputType | true
    _min?: TeacherSubjectMinAggregateInputType
    _max?: TeacherSubjectMaxAggregateInputType
  }

  export type TeacherSubjectGroupByOutputType = {
    id: string
    teacherId: string
    subjectId: string
    classId: string
    classArmId: string | null
    createdAt: Date
    _count: TeacherSubjectCountAggregateOutputType | null
    _min: TeacherSubjectMinAggregateOutputType | null
    _max: TeacherSubjectMaxAggregateOutputType | null
  }

  type GetTeacherSubjectGroupByPayload<T extends TeacherSubjectGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<TeacherSubjectGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof TeacherSubjectGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], TeacherSubjectGroupByOutputType[P]>
            : GetScalarType<T[P], TeacherSubjectGroupByOutputType[P]>
        }
      >
    >


  export type TeacherSubjectSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    teacherId?: boolean
    subjectId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | TeacherSubject$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["teacherSubject"]>

  export type TeacherSubjectSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    teacherId?: boolean
    subjectId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | TeacherSubject$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["teacherSubject"]>

  export type TeacherSubjectSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    teacherId?: boolean
    subjectId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | TeacherSubject$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["teacherSubject"]>

  export type TeacherSubjectSelectScalar = {
    id?: boolean
    teacherId?: boolean
    subjectId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
  }

  export type TeacherSubjectOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "teacherId" | "subjectId" | "classId" | "classArmId" | "createdAt", ExtArgs["result"]["teacherSubject"]>
  export type TeacherSubjectInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | TeacherSubject$classArmArgs<ExtArgs>
  }
  export type TeacherSubjectIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | TeacherSubject$classArmArgs<ExtArgs>
  }
  export type TeacherSubjectIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | TeacherSubject$classArmArgs<ExtArgs>
  }

  export type $TeacherSubjectPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "TeacherSubject"
    objects: {
      teacher: Prisma.$TeacherProfilePayload<ExtArgs>
      subject: Prisma.$SubjectPayload<ExtArgs>
      class: Prisma.$ClassPayload<ExtArgs>
      classArm: Prisma.$ClassArmPayload<ExtArgs> | null
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      teacherId: string
      subjectId: string
      classId: string
      classArmId: string | null
      createdAt: Date
    }, ExtArgs["result"]["teacherSubject"]>
    composites: {}
  }

  type TeacherSubjectGetPayload<S extends boolean | null | undefined | TeacherSubjectDefaultArgs> = $Result.GetResult<Prisma.$TeacherSubjectPayload, S>

  type TeacherSubjectCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<TeacherSubjectFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: TeacherSubjectCountAggregateInputType | true
    }

  export interface TeacherSubjectDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['TeacherSubject'], meta: { name: 'TeacherSubject' } }
    /**
     * Find zero or one TeacherSubject that matches the filter.
     * @param {TeacherSubjectFindUniqueArgs} args - Arguments to find a TeacherSubject
     * @example
     * // Get one TeacherSubject
     * const teacherSubject = await prisma.teacherSubject.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends TeacherSubjectFindUniqueArgs>(args: SelectSubset<T, TeacherSubjectFindUniqueArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one TeacherSubject that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {TeacherSubjectFindUniqueOrThrowArgs} args - Arguments to find a TeacherSubject
     * @example
     * // Get one TeacherSubject
     * const teacherSubject = await prisma.teacherSubject.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends TeacherSubjectFindUniqueOrThrowArgs>(args: SelectSubset<T, TeacherSubjectFindUniqueOrThrowArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TeacherSubject that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherSubjectFindFirstArgs} args - Arguments to find a TeacherSubject
     * @example
     * // Get one TeacherSubject
     * const teacherSubject = await prisma.teacherSubject.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends TeacherSubjectFindFirstArgs>(args?: SelectSubset<T, TeacherSubjectFindFirstArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TeacherSubject that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherSubjectFindFirstOrThrowArgs} args - Arguments to find a TeacherSubject
     * @example
     * // Get one TeacherSubject
     * const teacherSubject = await prisma.teacherSubject.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends TeacherSubjectFindFirstOrThrowArgs>(args?: SelectSubset<T, TeacherSubjectFindFirstOrThrowArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more TeacherSubjects that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherSubjectFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all TeacherSubjects
     * const teacherSubjects = await prisma.teacherSubject.findMany()
     * 
     * // Get first 10 TeacherSubjects
     * const teacherSubjects = await prisma.teacherSubject.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const teacherSubjectWithIdOnly = await prisma.teacherSubject.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends TeacherSubjectFindManyArgs>(args?: SelectSubset<T, TeacherSubjectFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a TeacherSubject.
     * @param {TeacherSubjectCreateArgs} args - Arguments to create a TeacherSubject.
     * @example
     * // Create one TeacherSubject
     * const TeacherSubject = await prisma.teacherSubject.create({
     *   data: {
     *     // ... data to create a TeacherSubject
     *   }
     * })
     * 
     */
    create<T extends TeacherSubjectCreateArgs>(args: SelectSubset<T, TeacherSubjectCreateArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many TeacherSubjects.
     * @param {TeacherSubjectCreateManyArgs} args - Arguments to create many TeacherSubjects.
     * @example
     * // Create many TeacherSubjects
     * const teacherSubject = await prisma.teacherSubject.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends TeacherSubjectCreateManyArgs>(args?: SelectSubset<T, TeacherSubjectCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many TeacherSubjects and returns the data saved in the database.
     * @param {TeacherSubjectCreateManyAndReturnArgs} args - Arguments to create many TeacherSubjects.
     * @example
     * // Create many TeacherSubjects
     * const teacherSubject = await prisma.teacherSubject.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many TeacherSubjects and only return the `id`
     * const teacherSubjectWithIdOnly = await prisma.teacherSubject.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends TeacherSubjectCreateManyAndReturnArgs>(args?: SelectSubset<T, TeacherSubjectCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a TeacherSubject.
     * @param {TeacherSubjectDeleteArgs} args - Arguments to delete one TeacherSubject.
     * @example
     * // Delete one TeacherSubject
     * const TeacherSubject = await prisma.teacherSubject.delete({
     *   where: {
     *     // ... filter to delete one TeacherSubject
     *   }
     * })
     * 
     */
    delete<T extends TeacherSubjectDeleteArgs>(args: SelectSubset<T, TeacherSubjectDeleteArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one TeacherSubject.
     * @param {TeacherSubjectUpdateArgs} args - Arguments to update one TeacherSubject.
     * @example
     * // Update one TeacherSubject
     * const teacherSubject = await prisma.teacherSubject.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends TeacherSubjectUpdateArgs>(args: SelectSubset<T, TeacherSubjectUpdateArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more TeacherSubjects.
     * @param {TeacherSubjectDeleteManyArgs} args - Arguments to filter TeacherSubjects to delete.
     * @example
     * // Delete a few TeacherSubjects
     * const { count } = await prisma.teacherSubject.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends TeacherSubjectDeleteManyArgs>(args?: SelectSubset<T, TeacherSubjectDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TeacherSubjects.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherSubjectUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many TeacherSubjects
     * const teacherSubject = await prisma.teacherSubject.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends TeacherSubjectUpdateManyArgs>(args: SelectSubset<T, TeacherSubjectUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TeacherSubjects and returns the data updated in the database.
     * @param {TeacherSubjectUpdateManyAndReturnArgs} args - Arguments to update many TeacherSubjects.
     * @example
     * // Update many TeacherSubjects
     * const teacherSubject = await prisma.teacherSubject.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more TeacherSubjects and only return the `id`
     * const teacherSubjectWithIdOnly = await prisma.teacherSubject.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends TeacherSubjectUpdateManyAndReturnArgs>(args: SelectSubset<T, TeacherSubjectUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one TeacherSubject.
     * @param {TeacherSubjectUpsertArgs} args - Arguments to update or create a TeacherSubject.
     * @example
     * // Update or create a TeacherSubject
     * const teacherSubject = await prisma.teacherSubject.upsert({
     *   create: {
     *     // ... data to create a TeacherSubject
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the TeacherSubject we want to update
     *   }
     * })
     */
    upsert<T extends TeacherSubjectUpsertArgs>(args: SelectSubset<T, TeacherSubjectUpsertArgs<ExtArgs>>): Prisma__TeacherSubjectClient<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of TeacherSubjects.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherSubjectCountArgs} args - Arguments to filter TeacherSubjects to count.
     * @example
     * // Count the number of TeacherSubjects
     * const count = await prisma.teacherSubject.count({
     *   where: {
     *     // ... the filter for the TeacherSubjects we want to count
     *   }
     * })
    **/
    count<T extends TeacherSubjectCountArgs>(
      args?: Subset<T, TeacherSubjectCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], TeacherSubjectCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a TeacherSubject.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherSubjectAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends TeacherSubjectAggregateArgs>(args: Subset<T, TeacherSubjectAggregateArgs>): Prisma.PrismaPromise<GetTeacherSubjectAggregateType<T>>

    /**
     * Group by TeacherSubject.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TeacherSubjectGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends TeacherSubjectGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: TeacherSubjectGroupByArgs['orderBy'] }
        : { orderBy?: TeacherSubjectGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, TeacherSubjectGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetTeacherSubjectGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the TeacherSubject model
   */
  readonly fields: TeacherSubjectFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for TeacherSubject.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__TeacherSubjectClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    teacher<T extends TeacherProfileDefaultArgs<ExtArgs> = {}>(args?: Subset<T, TeacherProfileDefaultArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    subject<T extends SubjectDefaultArgs<ExtArgs> = {}>(args?: Subset<T, SubjectDefaultArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    class<T extends ClassDefaultArgs<ExtArgs> = {}>(args?: Subset<T, ClassDefaultArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    classArm<T extends TeacherSubject$classArmArgs<ExtArgs> = {}>(args?: Subset<T, TeacherSubject$classArmArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the TeacherSubject model
   */
  interface TeacherSubjectFieldRefs {
    readonly id: FieldRef<"TeacherSubject", 'String'>
    readonly teacherId: FieldRef<"TeacherSubject", 'String'>
    readonly subjectId: FieldRef<"TeacherSubject", 'String'>
    readonly classId: FieldRef<"TeacherSubject", 'String'>
    readonly classArmId: FieldRef<"TeacherSubject", 'String'>
    readonly createdAt: FieldRef<"TeacherSubject", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * TeacherSubject findUnique
   */
  export type TeacherSubjectFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * Filter, which TeacherSubject to fetch.
     */
    where: TeacherSubjectWhereUniqueInput
  }

  /**
   * TeacherSubject findUniqueOrThrow
   */
  export type TeacherSubjectFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * Filter, which TeacherSubject to fetch.
     */
    where: TeacherSubjectWhereUniqueInput
  }

  /**
   * TeacherSubject findFirst
   */
  export type TeacherSubjectFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * Filter, which TeacherSubject to fetch.
     */
    where?: TeacherSubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherSubjects to fetch.
     */
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TeacherSubjects.
     */
    cursor?: TeacherSubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherSubjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherSubjects.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TeacherSubjects.
     */
    distinct?: TeacherSubjectScalarFieldEnum | TeacherSubjectScalarFieldEnum[]
  }

  /**
   * TeacherSubject findFirstOrThrow
   */
  export type TeacherSubjectFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * Filter, which TeacherSubject to fetch.
     */
    where?: TeacherSubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherSubjects to fetch.
     */
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TeacherSubjects.
     */
    cursor?: TeacherSubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherSubjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherSubjects.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TeacherSubjects.
     */
    distinct?: TeacherSubjectScalarFieldEnum | TeacherSubjectScalarFieldEnum[]
  }

  /**
   * TeacherSubject findMany
   */
  export type TeacherSubjectFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * Filter, which TeacherSubjects to fetch.
     */
    where?: TeacherSubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TeacherSubjects to fetch.
     */
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing TeacherSubjects.
     */
    cursor?: TeacherSubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TeacherSubjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TeacherSubjects.
     */
    skip?: number
    distinct?: TeacherSubjectScalarFieldEnum | TeacherSubjectScalarFieldEnum[]
  }

  /**
   * TeacherSubject create
   */
  export type TeacherSubjectCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * The data needed to create a TeacherSubject.
     */
    data: XOR<TeacherSubjectCreateInput, TeacherSubjectUncheckedCreateInput>
  }

  /**
   * TeacherSubject createMany
   */
  export type TeacherSubjectCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many TeacherSubjects.
     */
    data: TeacherSubjectCreateManyInput | TeacherSubjectCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * TeacherSubject createManyAndReturn
   */
  export type TeacherSubjectCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * The data used to create many TeacherSubjects.
     */
    data: TeacherSubjectCreateManyInput | TeacherSubjectCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * TeacherSubject update
   */
  export type TeacherSubjectUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * The data needed to update a TeacherSubject.
     */
    data: XOR<TeacherSubjectUpdateInput, TeacherSubjectUncheckedUpdateInput>
    /**
     * Choose, which TeacherSubject to update.
     */
    where: TeacherSubjectWhereUniqueInput
  }

  /**
   * TeacherSubject updateMany
   */
  export type TeacherSubjectUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update TeacherSubjects.
     */
    data: XOR<TeacherSubjectUpdateManyMutationInput, TeacherSubjectUncheckedUpdateManyInput>
    /**
     * Filter which TeacherSubjects to update
     */
    where?: TeacherSubjectWhereInput
    /**
     * Limit how many TeacherSubjects to update.
     */
    limit?: number
  }

  /**
   * TeacherSubject updateManyAndReturn
   */
  export type TeacherSubjectUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * The data used to update TeacherSubjects.
     */
    data: XOR<TeacherSubjectUpdateManyMutationInput, TeacherSubjectUncheckedUpdateManyInput>
    /**
     * Filter which TeacherSubjects to update
     */
    where?: TeacherSubjectWhereInput
    /**
     * Limit how many TeacherSubjects to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * TeacherSubject upsert
   */
  export type TeacherSubjectUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * The filter to search for the TeacherSubject to update in case it exists.
     */
    where: TeacherSubjectWhereUniqueInput
    /**
     * In case the TeacherSubject found by the `where` argument doesn't exist, create a new TeacherSubject with this data.
     */
    create: XOR<TeacherSubjectCreateInput, TeacherSubjectUncheckedCreateInput>
    /**
     * In case the TeacherSubject was found with the provided `where` argument, update it with this data.
     */
    update: XOR<TeacherSubjectUpdateInput, TeacherSubjectUncheckedUpdateInput>
  }

  /**
   * TeacherSubject delete
   */
  export type TeacherSubjectDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    /**
     * Filter which TeacherSubject to delete.
     */
    where: TeacherSubjectWhereUniqueInput
  }

  /**
   * TeacherSubject deleteMany
   */
  export type TeacherSubjectDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TeacherSubjects to delete
     */
    where?: TeacherSubjectWhereInput
    /**
     * Limit how many TeacherSubjects to delete.
     */
    limit?: number
  }

  /**
   * TeacherSubject.classArm
   */
  export type TeacherSubject$classArmArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    where?: ClassArmWhereInput
  }

  /**
   * TeacherSubject without action
   */
  export type TeacherSubjectDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
  }


  /**
   * Model ClassTeacher
   */

  export type AggregateClassTeacher = {
    _count: ClassTeacherCountAggregateOutputType | null
    _min: ClassTeacherMinAggregateOutputType | null
    _max: ClassTeacherMaxAggregateOutputType | null
  }

  export type ClassTeacherMinAggregateOutputType = {
    id: string | null
    teacherId: string | null
    classId: string | null
    classArmId: string | null
    createdAt: Date | null
  }

  export type ClassTeacherMaxAggregateOutputType = {
    id: string | null
    teacherId: string | null
    classId: string | null
    classArmId: string | null
    createdAt: Date | null
  }

  export type ClassTeacherCountAggregateOutputType = {
    id: number
    teacherId: number
    classId: number
    classArmId: number
    createdAt: number
    _all: number
  }


  export type ClassTeacherMinAggregateInputType = {
    id?: true
    teacherId?: true
    classId?: true
    classArmId?: true
    createdAt?: true
  }

  export type ClassTeacherMaxAggregateInputType = {
    id?: true
    teacherId?: true
    classId?: true
    classArmId?: true
    createdAt?: true
  }

  export type ClassTeacherCountAggregateInputType = {
    id?: true
    teacherId?: true
    classId?: true
    classArmId?: true
    createdAt?: true
    _all?: true
  }

  export type ClassTeacherAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ClassTeacher to aggregate.
     */
    where?: ClassTeacherWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassTeachers to fetch.
     */
    orderBy?: ClassTeacherOrderByWithRelationInput | ClassTeacherOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: ClassTeacherWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassTeachers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassTeachers.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned ClassTeachers
    **/
    _count?: true | ClassTeacherCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: ClassTeacherMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: ClassTeacherMaxAggregateInputType
  }

  export type GetClassTeacherAggregateType<T extends ClassTeacherAggregateArgs> = {
        [P in keyof T & keyof AggregateClassTeacher]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateClassTeacher[P]>
      : GetScalarType<T[P], AggregateClassTeacher[P]>
  }




  export type ClassTeacherGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassTeacherWhereInput
    orderBy?: ClassTeacherOrderByWithAggregationInput | ClassTeacherOrderByWithAggregationInput[]
    by: ClassTeacherScalarFieldEnum[] | ClassTeacherScalarFieldEnum
    having?: ClassTeacherScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: ClassTeacherCountAggregateInputType | true
    _min?: ClassTeacherMinAggregateInputType
    _max?: ClassTeacherMaxAggregateInputType
  }

  export type ClassTeacherGroupByOutputType = {
    id: string
    teacherId: string
    classId: string
    classArmId: string | null
    createdAt: Date
    _count: ClassTeacherCountAggregateOutputType | null
    _min: ClassTeacherMinAggregateOutputType | null
    _max: ClassTeacherMaxAggregateOutputType | null
  }

  type GetClassTeacherGroupByPayload<T extends ClassTeacherGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<ClassTeacherGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof ClassTeacherGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], ClassTeacherGroupByOutputType[P]>
            : GetScalarType<T[P], ClassTeacherGroupByOutputType[P]>
        }
      >
    >


  export type ClassTeacherSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    teacherId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | ClassTeacher$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["classTeacher"]>

  export type ClassTeacherSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    teacherId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | ClassTeacher$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["classTeacher"]>

  export type ClassTeacherSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    teacherId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | ClassTeacher$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["classTeacher"]>

  export type ClassTeacherSelectScalar = {
    id?: boolean
    teacherId?: boolean
    classId?: boolean
    classArmId?: boolean
    createdAt?: boolean
  }

  export type ClassTeacherOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "teacherId" | "classId" | "classArmId" | "createdAt", ExtArgs["result"]["classTeacher"]>
  export type ClassTeacherInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | ClassTeacher$classArmArgs<ExtArgs>
  }
  export type ClassTeacherIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | ClassTeacher$classArmArgs<ExtArgs>
  }
  export type ClassTeacherIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    teacher?: boolean | TeacherProfileDefaultArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | ClassTeacher$classArmArgs<ExtArgs>
  }

  export type $ClassTeacherPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "ClassTeacher"
    objects: {
      teacher: Prisma.$TeacherProfilePayload<ExtArgs>
      class: Prisma.$ClassPayload<ExtArgs>
      classArm: Prisma.$ClassArmPayload<ExtArgs> | null
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      teacherId: string
      classId: string
      classArmId: string | null
      createdAt: Date
    }, ExtArgs["result"]["classTeacher"]>
    composites: {}
  }

  type ClassTeacherGetPayload<S extends boolean | null | undefined | ClassTeacherDefaultArgs> = $Result.GetResult<Prisma.$ClassTeacherPayload, S>

  type ClassTeacherCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<ClassTeacherFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: ClassTeacherCountAggregateInputType | true
    }

  export interface ClassTeacherDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['ClassTeacher'], meta: { name: 'ClassTeacher' } }
    /**
     * Find zero or one ClassTeacher that matches the filter.
     * @param {ClassTeacherFindUniqueArgs} args - Arguments to find a ClassTeacher
     * @example
     * // Get one ClassTeacher
     * const classTeacher = await prisma.classTeacher.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends ClassTeacherFindUniqueArgs>(args: SelectSubset<T, ClassTeacherFindUniqueArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one ClassTeacher that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {ClassTeacherFindUniqueOrThrowArgs} args - Arguments to find a ClassTeacher
     * @example
     * // Get one ClassTeacher
     * const classTeacher = await prisma.classTeacher.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends ClassTeacherFindUniqueOrThrowArgs>(args: SelectSubset<T, ClassTeacherFindUniqueOrThrowArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first ClassTeacher that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassTeacherFindFirstArgs} args - Arguments to find a ClassTeacher
     * @example
     * // Get one ClassTeacher
     * const classTeacher = await prisma.classTeacher.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends ClassTeacherFindFirstArgs>(args?: SelectSubset<T, ClassTeacherFindFirstArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first ClassTeacher that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassTeacherFindFirstOrThrowArgs} args - Arguments to find a ClassTeacher
     * @example
     * // Get one ClassTeacher
     * const classTeacher = await prisma.classTeacher.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends ClassTeacherFindFirstOrThrowArgs>(args?: SelectSubset<T, ClassTeacherFindFirstOrThrowArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more ClassTeachers that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassTeacherFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all ClassTeachers
     * const classTeachers = await prisma.classTeacher.findMany()
     * 
     * // Get first 10 ClassTeachers
     * const classTeachers = await prisma.classTeacher.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const classTeacherWithIdOnly = await prisma.classTeacher.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends ClassTeacherFindManyArgs>(args?: SelectSubset<T, ClassTeacherFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a ClassTeacher.
     * @param {ClassTeacherCreateArgs} args - Arguments to create a ClassTeacher.
     * @example
     * // Create one ClassTeacher
     * const ClassTeacher = await prisma.classTeacher.create({
     *   data: {
     *     // ... data to create a ClassTeacher
     *   }
     * })
     * 
     */
    create<T extends ClassTeacherCreateArgs>(args: SelectSubset<T, ClassTeacherCreateArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many ClassTeachers.
     * @param {ClassTeacherCreateManyArgs} args - Arguments to create many ClassTeachers.
     * @example
     * // Create many ClassTeachers
     * const classTeacher = await prisma.classTeacher.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends ClassTeacherCreateManyArgs>(args?: SelectSubset<T, ClassTeacherCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many ClassTeachers and returns the data saved in the database.
     * @param {ClassTeacherCreateManyAndReturnArgs} args - Arguments to create many ClassTeachers.
     * @example
     * // Create many ClassTeachers
     * const classTeacher = await prisma.classTeacher.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many ClassTeachers and only return the `id`
     * const classTeacherWithIdOnly = await prisma.classTeacher.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends ClassTeacherCreateManyAndReturnArgs>(args?: SelectSubset<T, ClassTeacherCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a ClassTeacher.
     * @param {ClassTeacherDeleteArgs} args - Arguments to delete one ClassTeacher.
     * @example
     * // Delete one ClassTeacher
     * const ClassTeacher = await prisma.classTeacher.delete({
     *   where: {
     *     // ... filter to delete one ClassTeacher
     *   }
     * })
     * 
     */
    delete<T extends ClassTeacherDeleteArgs>(args: SelectSubset<T, ClassTeacherDeleteArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one ClassTeacher.
     * @param {ClassTeacherUpdateArgs} args - Arguments to update one ClassTeacher.
     * @example
     * // Update one ClassTeacher
     * const classTeacher = await prisma.classTeacher.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends ClassTeacherUpdateArgs>(args: SelectSubset<T, ClassTeacherUpdateArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more ClassTeachers.
     * @param {ClassTeacherDeleteManyArgs} args - Arguments to filter ClassTeachers to delete.
     * @example
     * // Delete a few ClassTeachers
     * const { count } = await prisma.classTeacher.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends ClassTeacherDeleteManyArgs>(args?: SelectSubset<T, ClassTeacherDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more ClassTeachers.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassTeacherUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many ClassTeachers
     * const classTeacher = await prisma.classTeacher.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends ClassTeacherUpdateManyArgs>(args: SelectSubset<T, ClassTeacherUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more ClassTeachers and returns the data updated in the database.
     * @param {ClassTeacherUpdateManyAndReturnArgs} args - Arguments to update many ClassTeachers.
     * @example
     * // Update many ClassTeachers
     * const classTeacher = await prisma.classTeacher.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more ClassTeachers and only return the `id`
     * const classTeacherWithIdOnly = await prisma.classTeacher.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends ClassTeacherUpdateManyAndReturnArgs>(args: SelectSubset<T, ClassTeacherUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one ClassTeacher.
     * @param {ClassTeacherUpsertArgs} args - Arguments to update or create a ClassTeacher.
     * @example
     * // Update or create a ClassTeacher
     * const classTeacher = await prisma.classTeacher.upsert({
     *   create: {
     *     // ... data to create a ClassTeacher
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the ClassTeacher we want to update
     *   }
     * })
     */
    upsert<T extends ClassTeacherUpsertArgs>(args: SelectSubset<T, ClassTeacherUpsertArgs<ExtArgs>>): Prisma__ClassTeacherClient<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of ClassTeachers.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassTeacherCountArgs} args - Arguments to filter ClassTeachers to count.
     * @example
     * // Count the number of ClassTeachers
     * const count = await prisma.classTeacher.count({
     *   where: {
     *     // ... the filter for the ClassTeachers we want to count
     *   }
     * })
    **/
    count<T extends ClassTeacherCountArgs>(
      args?: Subset<T, ClassTeacherCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], ClassTeacherCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a ClassTeacher.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassTeacherAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends ClassTeacherAggregateArgs>(args: Subset<T, ClassTeacherAggregateArgs>): Prisma.PrismaPromise<GetClassTeacherAggregateType<T>>

    /**
     * Group by ClassTeacher.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassTeacherGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends ClassTeacherGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: ClassTeacherGroupByArgs['orderBy'] }
        : { orderBy?: ClassTeacherGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, ClassTeacherGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetClassTeacherGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the ClassTeacher model
   */
  readonly fields: ClassTeacherFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for ClassTeacher.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__ClassTeacherClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    teacher<T extends TeacherProfileDefaultArgs<ExtArgs> = {}>(args?: Subset<T, TeacherProfileDefaultArgs<ExtArgs>>): Prisma__TeacherProfileClient<$Result.GetResult<Prisma.$TeacherProfilePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    class<T extends ClassDefaultArgs<ExtArgs> = {}>(args?: Subset<T, ClassDefaultArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    classArm<T extends ClassTeacher$classArmArgs<ExtArgs> = {}>(args?: Subset<T, ClassTeacher$classArmArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the ClassTeacher model
   */
  interface ClassTeacherFieldRefs {
    readonly id: FieldRef<"ClassTeacher", 'String'>
    readonly teacherId: FieldRef<"ClassTeacher", 'String'>
    readonly classId: FieldRef<"ClassTeacher", 'String'>
    readonly classArmId: FieldRef<"ClassTeacher", 'String'>
    readonly createdAt: FieldRef<"ClassTeacher", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * ClassTeacher findUnique
   */
  export type ClassTeacherFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * Filter, which ClassTeacher to fetch.
     */
    where: ClassTeacherWhereUniqueInput
  }

  /**
   * ClassTeacher findUniqueOrThrow
   */
  export type ClassTeacherFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * Filter, which ClassTeacher to fetch.
     */
    where: ClassTeacherWhereUniqueInput
  }

  /**
   * ClassTeacher findFirst
   */
  export type ClassTeacherFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * Filter, which ClassTeacher to fetch.
     */
    where?: ClassTeacherWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassTeachers to fetch.
     */
    orderBy?: ClassTeacherOrderByWithRelationInput | ClassTeacherOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ClassTeachers.
     */
    cursor?: ClassTeacherWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassTeachers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassTeachers.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ClassTeachers.
     */
    distinct?: ClassTeacherScalarFieldEnum | ClassTeacherScalarFieldEnum[]
  }

  /**
   * ClassTeacher findFirstOrThrow
   */
  export type ClassTeacherFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * Filter, which ClassTeacher to fetch.
     */
    where?: ClassTeacherWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassTeachers to fetch.
     */
    orderBy?: ClassTeacherOrderByWithRelationInput | ClassTeacherOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ClassTeachers.
     */
    cursor?: ClassTeacherWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassTeachers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassTeachers.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ClassTeachers.
     */
    distinct?: ClassTeacherScalarFieldEnum | ClassTeacherScalarFieldEnum[]
  }

  /**
   * ClassTeacher findMany
   */
  export type ClassTeacherFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * Filter, which ClassTeachers to fetch.
     */
    where?: ClassTeacherWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassTeachers to fetch.
     */
    orderBy?: ClassTeacherOrderByWithRelationInput | ClassTeacherOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing ClassTeachers.
     */
    cursor?: ClassTeacherWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassTeachers from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassTeachers.
     */
    skip?: number
    distinct?: ClassTeacherScalarFieldEnum | ClassTeacherScalarFieldEnum[]
  }

  /**
   * ClassTeacher create
   */
  export type ClassTeacherCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * The data needed to create a ClassTeacher.
     */
    data: XOR<ClassTeacherCreateInput, ClassTeacherUncheckedCreateInput>
  }

  /**
   * ClassTeacher createMany
   */
  export type ClassTeacherCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many ClassTeachers.
     */
    data: ClassTeacherCreateManyInput | ClassTeacherCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * ClassTeacher createManyAndReturn
   */
  export type ClassTeacherCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * The data used to create many ClassTeachers.
     */
    data: ClassTeacherCreateManyInput | ClassTeacherCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * ClassTeacher update
   */
  export type ClassTeacherUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * The data needed to update a ClassTeacher.
     */
    data: XOR<ClassTeacherUpdateInput, ClassTeacherUncheckedUpdateInput>
    /**
     * Choose, which ClassTeacher to update.
     */
    where: ClassTeacherWhereUniqueInput
  }

  /**
   * ClassTeacher updateMany
   */
  export type ClassTeacherUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update ClassTeachers.
     */
    data: XOR<ClassTeacherUpdateManyMutationInput, ClassTeacherUncheckedUpdateManyInput>
    /**
     * Filter which ClassTeachers to update
     */
    where?: ClassTeacherWhereInput
    /**
     * Limit how many ClassTeachers to update.
     */
    limit?: number
  }

  /**
   * ClassTeacher updateManyAndReturn
   */
  export type ClassTeacherUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * The data used to update ClassTeachers.
     */
    data: XOR<ClassTeacherUpdateManyMutationInput, ClassTeacherUncheckedUpdateManyInput>
    /**
     * Filter which ClassTeachers to update
     */
    where?: ClassTeacherWhereInput
    /**
     * Limit how many ClassTeachers to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * ClassTeacher upsert
   */
  export type ClassTeacherUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * The filter to search for the ClassTeacher to update in case it exists.
     */
    where: ClassTeacherWhereUniqueInput
    /**
     * In case the ClassTeacher found by the `where` argument doesn't exist, create a new ClassTeacher with this data.
     */
    create: XOR<ClassTeacherCreateInput, ClassTeacherUncheckedCreateInput>
    /**
     * In case the ClassTeacher was found with the provided `where` argument, update it with this data.
     */
    update: XOR<ClassTeacherUpdateInput, ClassTeacherUncheckedUpdateInput>
  }

  /**
   * ClassTeacher delete
   */
  export type ClassTeacherDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    /**
     * Filter which ClassTeacher to delete.
     */
    where: ClassTeacherWhereUniqueInput
  }

  /**
   * ClassTeacher deleteMany
   */
  export type ClassTeacherDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ClassTeachers to delete
     */
    where?: ClassTeacherWhereInput
    /**
     * Limit how many ClassTeachers to delete.
     */
    limit?: number
  }

  /**
   * ClassTeacher.classArm
   */
  export type ClassTeacher$classArmArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    where?: ClassArmWhereInput
  }

  /**
   * ClassTeacher without action
   */
  export type ClassTeacherDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
  }


  /**
   * Model StudentProfile
   */

  export type AggregateStudentProfile = {
    _count: StudentProfileCountAggregateOutputType | null
    _min: StudentProfileMinAggregateOutputType | null
    _max: StudentProfileMaxAggregateOutputType | null
  }

  export type StudentProfileMinAggregateOutputType = {
    id: string | null
    userId: string | null
    admissionNumber: string | null
    status: string | null
    classId: string | null
    firstName: string | null
    lastName: string | null
    middleName: string | null
    gender: string | null
    dateOfBirth: Date | null
    classArmId: string | null
    enrollmentDate: Date | null
    parentName: string | null
    parentPhone: string | null
    parentEmail: string | null
    parentAddress: string | null
    passportPhoto: string | null
  }

  export type StudentProfileMaxAggregateOutputType = {
    id: string | null
    userId: string | null
    admissionNumber: string | null
    status: string | null
    classId: string | null
    firstName: string | null
    lastName: string | null
    middleName: string | null
    gender: string | null
    dateOfBirth: Date | null
    classArmId: string | null
    enrollmentDate: Date | null
    parentName: string | null
    parentPhone: string | null
    parentEmail: string | null
    parentAddress: string | null
    passportPhoto: string | null
  }

  export type StudentProfileCountAggregateOutputType = {
    id: number
    userId: number
    admissionNumber: number
    status: number
    classId: number
    firstName: number
    lastName: number
    middleName: number
    gender: number
    dateOfBirth: number
    classArmId: number
    enrollmentDate: number
    parentName: number
    parentPhone: number
    parentEmail: number
    parentAddress: number
    passportPhoto: number
    _all: number
  }


  export type StudentProfileMinAggregateInputType = {
    id?: true
    userId?: true
    admissionNumber?: true
    status?: true
    classId?: true
    firstName?: true
    lastName?: true
    middleName?: true
    gender?: true
    dateOfBirth?: true
    classArmId?: true
    enrollmentDate?: true
    parentName?: true
    parentPhone?: true
    parentEmail?: true
    parentAddress?: true
    passportPhoto?: true
  }

  export type StudentProfileMaxAggregateInputType = {
    id?: true
    userId?: true
    admissionNumber?: true
    status?: true
    classId?: true
    firstName?: true
    lastName?: true
    middleName?: true
    gender?: true
    dateOfBirth?: true
    classArmId?: true
    enrollmentDate?: true
    parentName?: true
    parentPhone?: true
    parentEmail?: true
    parentAddress?: true
    passportPhoto?: true
  }

  export type StudentProfileCountAggregateInputType = {
    id?: true
    userId?: true
    admissionNumber?: true
    status?: true
    classId?: true
    firstName?: true
    lastName?: true
    middleName?: true
    gender?: true
    dateOfBirth?: true
    classArmId?: true
    enrollmentDate?: true
    parentName?: true
    parentPhone?: true
    parentEmail?: true
    parentAddress?: true
    passportPhoto?: true
    _all?: true
  }

  export type StudentProfileAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which StudentProfile to aggregate.
     */
    where?: StudentProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of StudentProfiles to fetch.
     */
    orderBy?: StudentProfileOrderByWithRelationInput | StudentProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: StudentProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` StudentProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` StudentProfiles.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned StudentProfiles
    **/
    _count?: true | StudentProfileCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: StudentProfileMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: StudentProfileMaxAggregateInputType
  }

  export type GetStudentProfileAggregateType<T extends StudentProfileAggregateArgs> = {
        [P in keyof T & keyof AggregateStudentProfile]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateStudentProfile[P]>
      : GetScalarType<T[P], AggregateStudentProfile[P]>
  }




  export type StudentProfileGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: StudentProfileWhereInput
    orderBy?: StudentProfileOrderByWithAggregationInput | StudentProfileOrderByWithAggregationInput[]
    by: StudentProfileScalarFieldEnum[] | StudentProfileScalarFieldEnum
    having?: StudentProfileScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: StudentProfileCountAggregateInputType | true
    _min?: StudentProfileMinAggregateInputType
    _max?: StudentProfileMaxAggregateInputType
  }

  export type StudentProfileGroupByOutputType = {
    id: string
    userId: string
    admissionNumber: string
    status: string
    classId: string
    firstName: string
    lastName: string
    middleName: string | null
    gender: string
    dateOfBirth: Date
    classArmId: string | null
    enrollmentDate: Date
    parentName: string
    parentPhone: string
    parentEmail: string | null
    parentAddress: string | null
    passportPhoto: string | null
    _count: StudentProfileCountAggregateOutputType | null
    _min: StudentProfileMinAggregateOutputType | null
    _max: StudentProfileMaxAggregateOutputType | null
  }

  type GetStudentProfileGroupByPayload<T extends StudentProfileGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<StudentProfileGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof StudentProfileGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], StudentProfileGroupByOutputType[P]>
            : GetScalarType<T[P], StudentProfileGroupByOutputType[P]>
        }
      >
    >


  export type StudentProfileSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    admissionNumber?: boolean
    status?: boolean
    classId?: boolean
    firstName?: boolean
    lastName?: boolean
    middleName?: boolean
    gender?: boolean
    dateOfBirth?: boolean
    classArmId?: boolean
    enrollmentDate?: boolean
    parentName?: boolean
    parentPhone?: boolean
    parentEmail?: boolean
    parentAddress?: boolean
    passportPhoto?: boolean
    scores?: boolean | StudentProfile$scoresArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | StudentProfile$classArmArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
    _count?: boolean | StudentProfileCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["studentProfile"]>

  export type StudentProfileSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    admissionNumber?: boolean
    status?: boolean
    classId?: boolean
    firstName?: boolean
    lastName?: boolean
    middleName?: boolean
    gender?: boolean
    dateOfBirth?: boolean
    classArmId?: boolean
    enrollmentDate?: boolean
    parentName?: boolean
    parentPhone?: boolean
    parentEmail?: boolean
    parentAddress?: boolean
    passportPhoto?: boolean
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | StudentProfile$classArmArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["studentProfile"]>

  export type StudentProfileSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    admissionNumber?: boolean
    status?: boolean
    classId?: boolean
    firstName?: boolean
    lastName?: boolean
    middleName?: boolean
    gender?: boolean
    dateOfBirth?: boolean
    classArmId?: boolean
    enrollmentDate?: boolean
    parentName?: boolean
    parentPhone?: boolean
    parentEmail?: boolean
    parentAddress?: boolean
    passportPhoto?: boolean
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | StudentProfile$classArmArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["studentProfile"]>

  export type StudentProfileSelectScalar = {
    id?: boolean
    userId?: boolean
    admissionNumber?: boolean
    status?: boolean
    classId?: boolean
    firstName?: boolean
    lastName?: boolean
    middleName?: boolean
    gender?: boolean
    dateOfBirth?: boolean
    classArmId?: boolean
    enrollmentDate?: boolean
    parentName?: boolean
    parentPhone?: boolean
    parentEmail?: boolean
    parentAddress?: boolean
    passportPhoto?: boolean
  }

  export type StudentProfileOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "userId" | "admissionNumber" | "status" | "classId" | "firstName" | "lastName" | "middleName" | "gender" | "dateOfBirth" | "classArmId" | "enrollmentDate" | "parentName" | "parentPhone" | "parentEmail" | "parentAddress" | "passportPhoto", ExtArgs["result"]["studentProfile"]>
  export type StudentProfileInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    scores?: boolean | StudentProfile$scoresArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | StudentProfile$classArmArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
    _count?: boolean | StudentProfileCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type StudentProfileIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | StudentProfile$classArmArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type StudentProfileIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | StudentProfile$classArmArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }

  export type $StudentProfilePayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "StudentProfile"
    objects: {
      scores: Prisma.$ScorePayload<ExtArgs>[]
      class: Prisma.$ClassPayload<ExtArgs>
      classArm: Prisma.$ClassArmPayload<ExtArgs> | null
      user: Prisma.$UserPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      userId: string
      admissionNumber: string
      status: string
      classId: string
      firstName: string
      lastName: string
      middleName: string | null
      gender: string
      dateOfBirth: Date
      classArmId: string | null
      enrollmentDate: Date
      parentName: string
      parentPhone: string
      parentEmail: string | null
      parentAddress: string | null
      passportPhoto: string | null
    }, ExtArgs["result"]["studentProfile"]>
    composites: {}
  }

  type StudentProfileGetPayload<S extends boolean | null | undefined | StudentProfileDefaultArgs> = $Result.GetResult<Prisma.$StudentProfilePayload, S>

  type StudentProfileCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<StudentProfileFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: StudentProfileCountAggregateInputType | true
    }

  export interface StudentProfileDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['StudentProfile'], meta: { name: 'StudentProfile' } }
    /**
     * Find zero or one StudentProfile that matches the filter.
     * @param {StudentProfileFindUniqueArgs} args - Arguments to find a StudentProfile
     * @example
     * // Get one StudentProfile
     * const studentProfile = await prisma.studentProfile.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends StudentProfileFindUniqueArgs>(args: SelectSubset<T, StudentProfileFindUniqueArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one StudentProfile that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {StudentProfileFindUniqueOrThrowArgs} args - Arguments to find a StudentProfile
     * @example
     * // Get one StudentProfile
     * const studentProfile = await prisma.studentProfile.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends StudentProfileFindUniqueOrThrowArgs>(args: SelectSubset<T, StudentProfileFindUniqueOrThrowArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first StudentProfile that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {StudentProfileFindFirstArgs} args - Arguments to find a StudentProfile
     * @example
     * // Get one StudentProfile
     * const studentProfile = await prisma.studentProfile.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends StudentProfileFindFirstArgs>(args?: SelectSubset<T, StudentProfileFindFirstArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first StudentProfile that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {StudentProfileFindFirstOrThrowArgs} args - Arguments to find a StudentProfile
     * @example
     * // Get one StudentProfile
     * const studentProfile = await prisma.studentProfile.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends StudentProfileFindFirstOrThrowArgs>(args?: SelectSubset<T, StudentProfileFindFirstOrThrowArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more StudentProfiles that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {StudentProfileFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all StudentProfiles
     * const studentProfiles = await prisma.studentProfile.findMany()
     * 
     * // Get first 10 StudentProfiles
     * const studentProfiles = await prisma.studentProfile.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const studentProfileWithIdOnly = await prisma.studentProfile.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends StudentProfileFindManyArgs>(args?: SelectSubset<T, StudentProfileFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a StudentProfile.
     * @param {StudentProfileCreateArgs} args - Arguments to create a StudentProfile.
     * @example
     * // Create one StudentProfile
     * const StudentProfile = await prisma.studentProfile.create({
     *   data: {
     *     // ... data to create a StudentProfile
     *   }
     * })
     * 
     */
    create<T extends StudentProfileCreateArgs>(args: SelectSubset<T, StudentProfileCreateArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many StudentProfiles.
     * @param {StudentProfileCreateManyArgs} args - Arguments to create many StudentProfiles.
     * @example
     * // Create many StudentProfiles
     * const studentProfile = await prisma.studentProfile.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends StudentProfileCreateManyArgs>(args?: SelectSubset<T, StudentProfileCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many StudentProfiles and returns the data saved in the database.
     * @param {StudentProfileCreateManyAndReturnArgs} args - Arguments to create many StudentProfiles.
     * @example
     * // Create many StudentProfiles
     * const studentProfile = await prisma.studentProfile.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many StudentProfiles and only return the `id`
     * const studentProfileWithIdOnly = await prisma.studentProfile.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends StudentProfileCreateManyAndReturnArgs>(args?: SelectSubset<T, StudentProfileCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a StudentProfile.
     * @param {StudentProfileDeleteArgs} args - Arguments to delete one StudentProfile.
     * @example
     * // Delete one StudentProfile
     * const StudentProfile = await prisma.studentProfile.delete({
     *   where: {
     *     // ... filter to delete one StudentProfile
     *   }
     * })
     * 
     */
    delete<T extends StudentProfileDeleteArgs>(args: SelectSubset<T, StudentProfileDeleteArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one StudentProfile.
     * @param {StudentProfileUpdateArgs} args - Arguments to update one StudentProfile.
     * @example
     * // Update one StudentProfile
     * const studentProfile = await prisma.studentProfile.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends StudentProfileUpdateArgs>(args: SelectSubset<T, StudentProfileUpdateArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more StudentProfiles.
     * @param {StudentProfileDeleteManyArgs} args - Arguments to filter StudentProfiles to delete.
     * @example
     * // Delete a few StudentProfiles
     * const { count } = await prisma.studentProfile.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends StudentProfileDeleteManyArgs>(args?: SelectSubset<T, StudentProfileDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more StudentProfiles.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {StudentProfileUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many StudentProfiles
     * const studentProfile = await prisma.studentProfile.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends StudentProfileUpdateManyArgs>(args: SelectSubset<T, StudentProfileUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more StudentProfiles and returns the data updated in the database.
     * @param {StudentProfileUpdateManyAndReturnArgs} args - Arguments to update many StudentProfiles.
     * @example
     * // Update many StudentProfiles
     * const studentProfile = await prisma.studentProfile.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more StudentProfiles and only return the `id`
     * const studentProfileWithIdOnly = await prisma.studentProfile.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends StudentProfileUpdateManyAndReturnArgs>(args: SelectSubset<T, StudentProfileUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one StudentProfile.
     * @param {StudentProfileUpsertArgs} args - Arguments to update or create a StudentProfile.
     * @example
     * // Update or create a StudentProfile
     * const studentProfile = await prisma.studentProfile.upsert({
     *   create: {
     *     // ... data to create a StudentProfile
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the StudentProfile we want to update
     *   }
     * })
     */
    upsert<T extends StudentProfileUpsertArgs>(args: SelectSubset<T, StudentProfileUpsertArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of StudentProfiles.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {StudentProfileCountArgs} args - Arguments to filter StudentProfiles to count.
     * @example
     * // Count the number of StudentProfiles
     * const count = await prisma.studentProfile.count({
     *   where: {
     *     // ... the filter for the StudentProfiles we want to count
     *   }
     * })
    **/
    count<T extends StudentProfileCountArgs>(
      args?: Subset<T, StudentProfileCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], StudentProfileCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a StudentProfile.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {StudentProfileAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends StudentProfileAggregateArgs>(args: Subset<T, StudentProfileAggregateArgs>): Prisma.PrismaPromise<GetStudentProfileAggregateType<T>>

    /**
     * Group by StudentProfile.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {StudentProfileGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends StudentProfileGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: StudentProfileGroupByArgs['orderBy'] }
        : { orderBy?: StudentProfileGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, StudentProfileGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetStudentProfileGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the StudentProfile model
   */
  readonly fields: StudentProfileFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for StudentProfile.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__StudentProfileClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    scores<T extends StudentProfile$scoresArgs<ExtArgs> = {}>(args?: Subset<T, StudentProfile$scoresArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    class<T extends ClassDefaultArgs<ExtArgs> = {}>(args?: Subset<T, ClassDefaultArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    classArm<T extends StudentProfile$classArmArgs<ExtArgs> = {}>(args?: Subset<T, StudentProfile$classArmArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    user<T extends UserDefaultArgs<ExtArgs> = {}>(args?: Subset<T, UserDefaultArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the StudentProfile model
   */
  interface StudentProfileFieldRefs {
    readonly id: FieldRef<"StudentProfile", 'String'>
    readonly userId: FieldRef<"StudentProfile", 'String'>
    readonly admissionNumber: FieldRef<"StudentProfile", 'String'>
    readonly status: FieldRef<"StudentProfile", 'String'>
    readonly classId: FieldRef<"StudentProfile", 'String'>
    readonly firstName: FieldRef<"StudentProfile", 'String'>
    readonly lastName: FieldRef<"StudentProfile", 'String'>
    readonly middleName: FieldRef<"StudentProfile", 'String'>
    readonly gender: FieldRef<"StudentProfile", 'String'>
    readonly dateOfBirth: FieldRef<"StudentProfile", 'DateTime'>
    readonly classArmId: FieldRef<"StudentProfile", 'String'>
    readonly enrollmentDate: FieldRef<"StudentProfile", 'DateTime'>
    readonly parentName: FieldRef<"StudentProfile", 'String'>
    readonly parentPhone: FieldRef<"StudentProfile", 'String'>
    readonly parentEmail: FieldRef<"StudentProfile", 'String'>
    readonly parentAddress: FieldRef<"StudentProfile", 'String'>
    readonly passportPhoto: FieldRef<"StudentProfile", 'String'>
  }
    

  // Custom InputTypes
  /**
   * StudentProfile findUnique
   */
  export type StudentProfileFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * Filter, which StudentProfile to fetch.
     */
    where: StudentProfileWhereUniqueInput
  }

  /**
   * StudentProfile findUniqueOrThrow
   */
  export type StudentProfileFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * Filter, which StudentProfile to fetch.
     */
    where: StudentProfileWhereUniqueInput
  }

  /**
   * StudentProfile findFirst
   */
  export type StudentProfileFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * Filter, which StudentProfile to fetch.
     */
    where?: StudentProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of StudentProfiles to fetch.
     */
    orderBy?: StudentProfileOrderByWithRelationInput | StudentProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for StudentProfiles.
     */
    cursor?: StudentProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` StudentProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` StudentProfiles.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of StudentProfiles.
     */
    distinct?: StudentProfileScalarFieldEnum | StudentProfileScalarFieldEnum[]
  }

  /**
   * StudentProfile findFirstOrThrow
   */
  export type StudentProfileFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * Filter, which StudentProfile to fetch.
     */
    where?: StudentProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of StudentProfiles to fetch.
     */
    orderBy?: StudentProfileOrderByWithRelationInput | StudentProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for StudentProfiles.
     */
    cursor?: StudentProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` StudentProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` StudentProfiles.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of StudentProfiles.
     */
    distinct?: StudentProfileScalarFieldEnum | StudentProfileScalarFieldEnum[]
  }

  /**
   * StudentProfile findMany
   */
  export type StudentProfileFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * Filter, which StudentProfiles to fetch.
     */
    where?: StudentProfileWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of StudentProfiles to fetch.
     */
    orderBy?: StudentProfileOrderByWithRelationInput | StudentProfileOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing StudentProfiles.
     */
    cursor?: StudentProfileWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` StudentProfiles from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` StudentProfiles.
     */
    skip?: number
    distinct?: StudentProfileScalarFieldEnum | StudentProfileScalarFieldEnum[]
  }

  /**
   * StudentProfile create
   */
  export type StudentProfileCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * The data needed to create a StudentProfile.
     */
    data: XOR<StudentProfileCreateInput, StudentProfileUncheckedCreateInput>
  }

  /**
   * StudentProfile createMany
   */
  export type StudentProfileCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many StudentProfiles.
     */
    data: StudentProfileCreateManyInput | StudentProfileCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * StudentProfile createManyAndReturn
   */
  export type StudentProfileCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * The data used to create many StudentProfiles.
     */
    data: StudentProfileCreateManyInput | StudentProfileCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * StudentProfile update
   */
  export type StudentProfileUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * The data needed to update a StudentProfile.
     */
    data: XOR<StudentProfileUpdateInput, StudentProfileUncheckedUpdateInput>
    /**
     * Choose, which StudentProfile to update.
     */
    where: StudentProfileWhereUniqueInput
  }

  /**
   * StudentProfile updateMany
   */
  export type StudentProfileUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update StudentProfiles.
     */
    data: XOR<StudentProfileUpdateManyMutationInput, StudentProfileUncheckedUpdateManyInput>
    /**
     * Filter which StudentProfiles to update
     */
    where?: StudentProfileWhereInput
    /**
     * Limit how many StudentProfiles to update.
     */
    limit?: number
  }

  /**
   * StudentProfile updateManyAndReturn
   */
  export type StudentProfileUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * The data used to update StudentProfiles.
     */
    data: XOR<StudentProfileUpdateManyMutationInput, StudentProfileUncheckedUpdateManyInput>
    /**
     * Filter which StudentProfiles to update
     */
    where?: StudentProfileWhereInput
    /**
     * Limit how many StudentProfiles to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * StudentProfile upsert
   */
  export type StudentProfileUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * The filter to search for the StudentProfile to update in case it exists.
     */
    where: StudentProfileWhereUniqueInput
    /**
     * In case the StudentProfile found by the `where` argument doesn't exist, create a new StudentProfile with this data.
     */
    create: XOR<StudentProfileCreateInput, StudentProfileUncheckedCreateInput>
    /**
     * In case the StudentProfile was found with the provided `where` argument, update it with this data.
     */
    update: XOR<StudentProfileUpdateInput, StudentProfileUncheckedUpdateInput>
  }

  /**
   * StudentProfile delete
   */
  export type StudentProfileDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    /**
     * Filter which StudentProfile to delete.
     */
    where: StudentProfileWhereUniqueInput
  }

  /**
   * StudentProfile deleteMany
   */
  export type StudentProfileDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which StudentProfiles to delete
     */
    where?: StudentProfileWhereInput
    /**
     * Limit how many StudentProfiles to delete.
     */
    limit?: number
  }

  /**
   * StudentProfile.scores
   */
  export type StudentProfile$scoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    where?: ScoreWhereInput
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    cursor?: ScoreWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ScoreScalarFieldEnum | ScoreScalarFieldEnum[]
  }

  /**
   * StudentProfile.classArm
   */
  export type StudentProfile$classArmArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    where?: ClassArmWhereInput
  }

  /**
   * StudentProfile without action
   */
  export type StudentProfileDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
  }


  /**
   * Model AcademicSession
   */

  export type AggregateAcademicSession = {
    _count: AcademicSessionCountAggregateOutputType | null
    _min: AcademicSessionMinAggregateOutputType | null
    _max: AcademicSessionMaxAggregateOutputType | null
  }

  export type AcademicSessionMinAggregateOutputType = {
    id: string | null
    name: string | null
    startDate: Date | null
    endDate: Date | null
    isActive: boolean | null
    schoolId: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AcademicSessionMaxAggregateOutputType = {
    id: string | null
    name: string | null
    startDate: Date | null
    endDate: Date | null
    isActive: boolean | null
    schoolId: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AcademicSessionCountAggregateOutputType = {
    id: number
    name: number
    startDate: number
    endDate: number
    isActive: number
    schoolId: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type AcademicSessionMinAggregateInputType = {
    id?: true
    name?: true
    startDate?: true
    endDate?: true
    isActive?: true
    schoolId?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AcademicSessionMaxAggregateInputType = {
    id?: true
    name?: true
    startDate?: true
    endDate?: true
    isActive?: true
    schoolId?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AcademicSessionCountAggregateInputType = {
    id?: true
    name?: true
    startDate?: true
    endDate?: true
    isActive?: true
    schoolId?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type AcademicSessionAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AcademicSession to aggregate.
     */
    where?: AcademicSessionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicSessions to fetch.
     */
    orderBy?: AcademicSessionOrderByWithRelationInput | AcademicSessionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: AcademicSessionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicSessions from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicSessions.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned AcademicSessions
    **/
    _count?: true | AcademicSessionCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: AcademicSessionMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: AcademicSessionMaxAggregateInputType
  }

  export type GetAcademicSessionAggregateType<T extends AcademicSessionAggregateArgs> = {
        [P in keyof T & keyof AggregateAcademicSession]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateAcademicSession[P]>
      : GetScalarType<T[P], AggregateAcademicSession[P]>
  }




  export type AcademicSessionGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AcademicSessionWhereInput
    orderBy?: AcademicSessionOrderByWithAggregationInput | AcademicSessionOrderByWithAggregationInput[]
    by: AcademicSessionScalarFieldEnum[] | AcademicSessionScalarFieldEnum
    having?: AcademicSessionScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: AcademicSessionCountAggregateInputType | true
    _min?: AcademicSessionMinAggregateInputType
    _max?: AcademicSessionMaxAggregateInputType
  }

  export type AcademicSessionGroupByOutputType = {
    id: string
    name: string
    startDate: Date
    endDate: Date
    isActive: boolean
    schoolId: string
    createdAt: Date
    updatedAt: Date
    _count: AcademicSessionCountAggregateOutputType | null
    _min: AcademicSessionMinAggregateOutputType | null
    _max: AcademicSessionMaxAggregateOutputType | null
  }

  type GetAcademicSessionGroupByPayload<T extends AcademicSessionGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<AcademicSessionGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof AcademicSessionGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], AcademicSessionGroupByOutputType[P]>
            : GetScalarType<T[P], AcademicSessionGroupByOutputType[P]>
        }
      >
    >


  export type AcademicSessionSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    terms?: boolean | AcademicSession$termsArgs<ExtArgs>
    scores?: boolean | AcademicSession$scoresArgs<ExtArgs>
    _count?: boolean | AcademicSessionCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["academicSession"]>

  export type AcademicSessionSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["academicSession"]>

  export type AcademicSessionSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["academicSession"]>

  export type AcademicSessionSelectScalar = {
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type AcademicSessionOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "name" | "startDate" | "endDate" | "isActive" | "schoolId" | "createdAt" | "updatedAt", ExtArgs["result"]["academicSession"]>
  export type AcademicSessionInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    terms?: boolean | AcademicSession$termsArgs<ExtArgs>
    scores?: boolean | AcademicSession$scoresArgs<ExtArgs>
    _count?: boolean | AcademicSessionCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type AcademicSessionIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }
  export type AcademicSessionIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }

  export type $AcademicSessionPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "AcademicSession"
    objects: {
      school: Prisma.$SchoolPayload<ExtArgs>
      terms: Prisma.$AcademicTermPayload<ExtArgs>[]
      scores: Prisma.$ScorePayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      name: string
      startDate: Date
      endDate: Date
      isActive: boolean
      schoolId: string
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["academicSession"]>
    composites: {}
  }

  type AcademicSessionGetPayload<S extends boolean | null | undefined | AcademicSessionDefaultArgs> = $Result.GetResult<Prisma.$AcademicSessionPayload, S>

  type AcademicSessionCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<AcademicSessionFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: AcademicSessionCountAggregateInputType | true
    }

  export interface AcademicSessionDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['AcademicSession'], meta: { name: 'AcademicSession' } }
    /**
     * Find zero or one AcademicSession that matches the filter.
     * @param {AcademicSessionFindUniqueArgs} args - Arguments to find a AcademicSession
     * @example
     * // Get one AcademicSession
     * const academicSession = await prisma.academicSession.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends AcademicSessionFindUniqueArgs>(args: SelectSubset<T, AcademicSessionFindUniqueArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one AcademicSession that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {AcademicSessionFindUniqueOrThrowArgs} args - Arguments to find a AcademicSession
     * @example
     * // Get one AcademicSession
     * const academicSession = await prisma.academicSession.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends AcademicSessionFindUniqueOrThrowArgs>(args: SelectSubset<T, AcademicSessionFindUniqueOrThrowArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AcademicSession that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicSessionFindFirstArgs} args - Arguments to find a AcademicSession
     * @example
     * // Get one AcademicSession
     * const academicSession = await prisma.academicSession.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends AcademicSessionFindFirstArgs>(args?: SelectSubset<T, AcademicSessionFindFirstArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AcademicSession that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicSessionFindFirstOrThrowArgs} args - Arguments to find a AcademicSession
     * @example
     * // Get one AcademicSession
     * const academicSession = await prisma.academicSession.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends AcademicSessionFindFirstOrThrowArgs>(args?: SelectSubset<T, AcademicSessionFindFirstOrThrowArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more AcademicSessions that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicSessionFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all AcademicSessions
     * const academicSessions = await prisma.academicSession.findMany()
     * 
     * // Get first 10 AcademicSessions
     * const academicSessions = await prisma.academicSession.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const academicSessionWithIdOnly = await prisma.academicSession.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends AcademicSessionFindManyArgs>(args?: SelectSubset<T, AcademicSessionFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a AcademicSession.
     * @param {AcademicSessionCreateArgs} args - Arguments to create a AcademicSession.
     * @example
     * // Create one AcademicSession
     * const AcademicSession = await prisma.academicSession.create({
     *   data: {
     *     // ... data to create a AcademicSession
     *   }
     * })
     * 
     */
    create<T extends AcademicSessionCreateArgs>(args: SelectSubset<T, AcademicSessionCreateArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many AcademicSessions.
     * @param {AcademicSessionCreateManyArgs} args - Arguments to create many AcademicSessions.
     * @example
     * // Create many AcademicSessions
     * const academicSession = await prisma.academicSession.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends AcademicSessionCreateManyArgs>(args?: SelectSubset<T, AcademicSessionCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many AcademicSessions and returns the data saved in the database.
     * @param {AcademicSessionCreateManyAndReturnArgs} args - Arguments to create many AcademicSessions.
     * @example
     * // Create many AcademicSessions
     * const academicSession = await prisma.academicSession.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many AcademicSessions and only return the `id`
     * const academicSessionWithIdOnly = await prisma.academicSession.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends AcademicSessionCreateManyAndReturnArgs>(args?: SelectSubset<T, AcademicSessionCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a AcademicSession.
     * @param {AcademicSessionDeleteArgs} args - Arguments to delete one AcademicSession.
     * @example
     * // Delete one AcademicSession
     * const AcademicSession = await prisma.academicSession.delete({
     *   where: {
     *     // ... filter to delete one AcademicSession
     *   }
     * })
     * 
     */
    delete<T extends AcademicSessionDeleteArgs>(args: SelectSubset<T, AcademicSessionDeleteArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one AcademicSession.
     * @param {AcademicSessionUpdateArgs} args - Arguments to update one AcademicSession.
     * @example
     * // Update one AcademicSession
     * const academicSession = await prisma.academicSession.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends AcademicSessionUpdateArgs>(args: SelectSubset<T, AcademicSessionUpdateArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more AcademicSessions.
     * @param {AcademicSessionDeleteManyArgs} args - Arguments to filter AcademicSessions to delete.
     * @example
     * // Delete a few AcademicSessions
     * const { count } = await prisma.academicSession.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends AcademicSessionDeleteManyArgs>(args?: SelectSubset<T, AcademicSessionDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AcademicSessions.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicSessionUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many AcademicSessions
     * const academicSession = await prisma.academicSession.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends AcademicSessionUpdateManyArgs>(args: SelectSubset<T, AcademicSessionUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AcademicSessions and returns the data updated in the database.
     * @param {AcademicSessionUpdateManyAndReturnArgs} args - Arguments to update many AcademicSessions.
     * @example
     * // Update many AcademicSessions
     * const academicSession = await prisma.academicSession.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more AcademicSessions and only return the `id`
     * const academicSessionWithIdOnly = await prisma.academicSession.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends AcademicSessionUpdateManyAndReturnArgs>(args: SelectSubset<T, AcademicSessionUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one AcademicSession.
     * @param {AcademicSessionUpsertArgs} args - Arguments to update or create a AcademicSession.
     * @example
     * // Update or create a AcademicSession
     * const academicSession = await prisma.academicSession.upsert({
     *   create: {
     *     // ... data to create a AcademicSession
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the AcademicSession we want to update
     *   }
     * })
     */
    upsert<T extends AcademicSessionUpsertArgs>(args: SelectSubset<T, AcademicSessionUpsertArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of AcademicSessions.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicSessionCountArgs} args - Arguments to filter AcademicSessions to count.
     * @example
     * // Count the number of AcademicSessions
     * const count = await prisma.academicSession.count({
     *   where: {
     *     // ... the filter for the AcademicSessions we want to count
     *   }
     * })
    **/
    count<T extends AcademicSessionCountArgs>(
      args?: Subset<T, AcademicSessionCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], AcademicSessionCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a AcademicSession.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicSessionAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends AcademicSessionAggregateArgs>(args: Subset<T, AcademicSessionAggregateArgs>): Prisma.PrismaPromise<GetAcademicSessionAggregateType<T>>

    /**
     * Group by AcademicSession.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicSessionGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends AcademicSessionGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: AcademicSessionGroupByArgs['orderBy'] }
        : { orderBy?: AcademicSessionGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, AcademicSessionGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetAcademicSessionGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the AcademicSession model
   */
  readonly fields: AcademicSessionFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for AcademicSession.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__AcademicSessionClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    school<T extends SchoolDefaultArgs<ExtArgs> = {}>(args?: Subset<T, SchoolDefaultArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    terms<T extends AcademicSession$termsArgs<ExtArgs> = {}>(args?: Subset<T, AcademicSession$termsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    scores<T extends AcademicSession$scoresArgs<ExtArgs> = {}>(args?: Subset<T, AcademicSession$scoresArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the AcademicSession model
   */
  interface AcademicSessionFieldRefs {
    readonly id: FieldRef<"AcademicSession", 'String'>
    readonly name: FieldRef<"AcademicSession", 'String'>
    readonly startDate: FieldRef<"AcademicSession", 'DateTime'>
    readonly endDate: FieldRef<"AcademicSession", 'DateTime'>
    readonly isActive: FieldRef<"AcademicSession", 'Boolean'>
    readonly schoolId: FieldRef<"AcademicSession", 'String'>
    readonly createdAt: FieldRef<"AcademicSession", 'DateTime'>
    readonly updatedAt: FieldRef<"AcademicSession", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * AcademicSession findUnique
   */
  export type AcademicSessionFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * Filter, which AcademicSession to fetch.
     */
    where: AcademicSessionWhereUniqueInput
  }

  /**
   * AcademicSession findUniqueOrThrow
   */
  export type AcademicSessionFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * Filter, which AcademicSession to fetch.
     */
    where: AcademicSessionWhereUniqueInput
  }

  /**
   * AcademicSession findFirst
   */
  export type AcademicSessionFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * Filter, which AcademicSession to fetch.
     */
    where?: AcademicSessionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicSessions to fetch.
     */
    orderBy?: AcademicSessionOrderByWithRelationInput | AcademicSessionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AcademicSessions.
     */
    cursor?: AcademicSessionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicSessions from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicSessions.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AcademicSessions.
     */
    distinct?: AcademicSessionScalarFieldEnum | AcademicSessionScalarFieldEnum[]
  }

  /**
   * AcademicSession findFirstOrThrow
   */
  export type AcademicSessionFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * Filter, which AcademicSession to fetch.
     */
    where?: AcademicSessionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicSessions to fetch.
     */
    orderBy?: AcademicSessionOrderByWithRelationInput | AcademicSessionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AcademicSessions.
     */
    cursor?: AcademicSessionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicSessions from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicSessions.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AcademicSessions.
     */
    distinct?: AcademicSessionScalarFieldEnum | AcademicSessionScalarFieldEnum[]
  }

  /**
   * AcademicSession findMany
   */
  export type AcademicSessionFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * Filter, which AcademicSessions to fetch.
     */
    where?: AcademicSessionWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicSessions to fetch.
     */
    orderBy?: AcademicSessionOrderByWithRelationInput | AcademicSessionOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing AcademicSessions.
     */
    cursor?: AcademicSessionWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicSessions from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicSessions.
     */
    skip?: number
    distinct?: AcademicSessionScalarFieldEnum | AcademicSessionScalarFieldEnum[]
  }

  /**
   * AcademicSession create
   */
  export type AcademicSessionCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * The data needed to create a AcademicSession.
     */
    data: XOR<AcademicSessionCreateInput, AcademicSessionUncheckedCreateInput>
  }

  /**
   * AcademicSession createMany
   */
  export type AcademicSessionCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many AcademicSessions.
     */
    data: AcademicSessionCreateManyInput | AcademicSessionCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * AcademicSession createManyAndReturn
   */
  export type AcademicSessionCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * The data used to create many AcademicSessions.
     */
    data: AcademicSessionCreateManyInput | AcademicSessionCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * AcademicSession update
   */
  export type AcademicSessionUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * The data needed to update a AcademicSession.
     */
    data: XOR<AcademicSessionUpdateInput, AcademicSessionUncheckedUpdateInput>
    /**
     * Choose, which AcademicSession to update.
     */
    where: AcademicSessionWhereUniqueInput
  }

  /**
   * AcademicSession updateMany
   */
  export type AcademicSessionUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update AcademicSessions.
     */
    data: XOR<AcademicSessionUpdateManyMutationInput, AcademicSessionUncheckedUpdateManyInput>
    /**
     * Filter which AcademicSessions to update
     */
    where?: AcademicSessionWhereInput
    /**
     * Limit how many AcademicSessions to update.
     */
    limit?: number
  }

  /**
   * AcademicSession updateManyAndReturn
   */
  export type AcademicSessionUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * The data used to update AcademicSessions.
     */
    data: XOR<AcademicSessionUpdateManyMutationInput, AcademicSessionUncheckedUpdateManyInput>
    /**
     * Filter which AcademicSessions to update
     */
    where?: AcademicSessionWhereInput
    /**
     * Limit how many AcademicSessions to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * AcademicSession upsert
   */
  export type AcademicSessionUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * The filter to search for the AcademicSession to update in case it exists.
     */
    where: AcademicSessionWhereUniqueInput
    /**
     * In case the AcademicSession found by the `where` argument doesn't exist, create a new AcademicSession with this data.
     */
    create: XOR<AcademicSessionCreateInput, AcademicSessionUncheckedCreateInput>
    /**
     * In case the AcademicSession was found with the provided `where` argument, update it with this data.
     */
    update: XOR<AcademicSessionUpdateInput, AcademicSessionUncheckedUpdateInput>
  }

  /**
   * AcademicSession delete
   */
  export type AcademicSessionDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
    /**
     * Filter which AcademicSession to delete.
     */
    where: AcademicSessionWhereUniqueInput
  }

  /**
   * AcademicSession deleteMany
   */
  export type AcademicSessionDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AcademicSessions to delete
     */
    where?: AcademicSessionWhereInput
    /**
     * Limit how many AcademicSessions to delete.
     */
    limit?: number
  }

  /**
   * AcademicSession.terms
   */
  export type AcademicSession$termsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    where?: AcademicTermWhereInput
    orderBy?: AcademicTermOrderByWithRelationInput | AcademicTermOrderByWithRelationInput[]
    cursor?: AcademicTermWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AcademicTermScalarFieldEnum | AcademicTermScalarFieldEnum[]
  }

  /**
   * AcademicSession.scores
   */
  export type AcademicSession$scoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    where?: ScoreWhereInput
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    cursor?: ScoreWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ScoreScalarFieldEnum | ScoreScalarFieldEnum[]
  }

  /**
   * AcademicSession without action
   */
  export type AcademicSessionDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicSession
     */
    select?: AcademicSessionSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicSession
     */
    omit?: AcademicSessionOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicSessionInclude<ExtArgs> | null
  }


  /**
   * Model AcademicTerm
   */

  export type AggregateAcademicTerm = {
    _count: AcademicTermCountAggregateOutputType | null
    _min: AcademicTermMinAggregateOutputType | null
    _max: AcademicTermMaxAggregateOutputType | null
  }

  export type AcademicTermMinAggregateOutputType = {
    id: string | null
    name: string | null
    startDate: Date | null
    endDate: Date | null
    isActive: boolean | null
    schoolId: string | null
    sessionId: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AcademicTermMaxAggregateOutputType = {
    id: string | null
    name: string | null
    startDate: Date | null
    endDate: Date | null
    isActive: boolean | null
    schoolId: string | null
    sessionId: string | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AcademicTermCountAggregateOutputType = {
    id: number
    name: number
    startDate: number
    endDate: number
    isActive: number
    schoolId: number
    sessionId: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type AcademicTermMinAggregateInputType = {
    id?: true
    name?: true
    startDate?: true
    endDate?: true
    isActive?: true
    schoolId?: true
    sessionId?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AcademicTermMaxAggregateInputType = {
    id?: true
    name?: true
    startDate?: true
    endDate?: true
    isActive?: true
    schoolId?: true
    sessionId?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AcademicTermCountAggregateInputType = {
    id?: true
    name?: true
    startDate?: true
    endDate?: true
    isActive?: true
    schoolId?: true
    sessionId?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type AcademicTermAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AcademicTerm to aggregate.
     */
    where?: AcademicTermWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicTerms to fetch.
     */
    orderBy?: AcademicTermOrderByWithRelationInput | AcademicTermOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: AcademicTermWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicTerms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicTerms.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned AcademicTerms
    **/
    _count?: true | AcademicTermCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: AcademicTermMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: AcademicTermMaxAggregateInputType
  }

  export type GetAcademicTermAggregateType<T extends AcademicTermAggregateArgs> = {
        [P in keyof T & keyof AggregateAcademicTerm]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateAcademicTerm[P]>
      : GetScalarType<T[P], AggregateAcademicTerm[P]>
  }




  export type AcademicTermGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AcademicTermWhereInput
    orderBy?: AcademicTermOrderByWithAggregationInput | AcademicTermOrderByWithAggregationInput[]
    by: AcademicTermScalarFieldEnum[] | AcademicTermScalarFieldEnum
    having?: AcademicTermScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: AcademicTermCountAggregateInputType | true
    _min?: AcademicTermMinAggregateInputType
    _max?: AcademicTermMaxAggregateInputType
  }

  export type AcademicTermGroupByOutputType = {
    id: string
    name: string
    startDate: Date
    endDate: Date
    isActive: boolean
    schoolId: string
    sessionId: string
    createdAt: Date
    updatedAt: Date
    _count: AcademicTermCountAggregateOutputType | null
    _min: AcademicTermMinAggregateOutputType | null
    _max: AcademicTermMaxAggregateOutputType | null
  }

  type GetAcademicTermGroupByPayload<T extends AcademicTermGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<AcademicTermGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof AcademicTermGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], AcademicTermGroupByOutputType[P]>
            : GetScalarType<T[P], AcademicTermGroupByOutputType[P]>
        }
      >
    >


  export type AcademicTermSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    sessionId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    scores?: boolean | AcademicTerm$scoresArgs<ExtArgs>
    _count?: boolean | AcademicTermCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["academicTerm"]>

  export type AcademicTermSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    sessionId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["academicTerm"]>

  export type AcademicTermSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    sessionId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["academicTerm"]>

  export type AcademicTermSelectScalar = {
    id?: boolean
    name?: boolean
    startDate?: boolean
    endDate?: boolean
    isActive?: boolean
    schoolId?: boolean
    sessionId?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type AcademicTermOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "name" | "startDate" | "endDate" | "isActive" | "schoolId" | "sessionId" | "createdAt" | "updatedAt", ExtArgs["result"]["academicTerm"]>
  export type AcademicTermInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    scores?: boolean | AcademicTerm$scoresArgs<ExtArgs>
    _count?: boolean | AcademicTermCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type AcademicTermIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
  }
  export type AcademicTermIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
  }

  export type $AcademicTermPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "AcademicTerm"
    objects: {
      school: Prisma.$SchoolPayload<ExtArgs>
      session: Prisma.$AcademicSessionPayload<ExtArgs>
      scores: Prisma.$ScorePayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      name: string
      startDate: Date
      endDate: Date
      isActive: boolean
      schoolId: string
      sessionId: string
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["academicTerm"]>
    composites: {}
  }

  type AcademicTermGetPayload<S extends boolean | null | undefined | AcademicTermDefaultArgs> = $Result.GetResult<Prisma.$AcademicTermPayload, S>

  type AcademicTermCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<AcademicTermFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: AcademicTermCountAggregateInputType | true
    }

  export interface AcademicTermDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['AcademicTerm'], meta: { name: 'AcademicTerm' } }
    /**
     * Find zero or one AcademicTerm that matches the filter.
     * @param {AcademicTermFindUniqueArgs} args - Arguments to find a AcademicTerm
     * @example
     * // Get one AcademicTerm
     * const academicTerm = await prisma.academicTerm.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends AcademicTermFindUniqueArgs>(args: SelectSubset<T, AcademicTermFindUniqueArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one AcademicTerm that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {AcademicTermFindUniqueOrThrowArgs} args - Arguments to find a AcademicTerm
     * @example
     * // Get one AcademicTerm
     * const academicTerm = await prisma.academicTerm.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends AcademicTermFindUniqueOrThrowArgs>(args: SelectSubset<T, AcademicTermFindUniqueOrThrowArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AcademicTerm that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicTermFindFirstArgs} args - Arguments to find a AcademicTerm
     * @example
     * // Get one AcademicTerm
     * const academicTerm = await prisma.academicTerm.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends AcademicTermFindFirstArgs>(args?: SelectSubset<T, AcademicTermFindFirstArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AcademicTerm that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicTermFindFirstOrThrowArgs} args - Arguments to find a AcademicTerm
     * @example
     * // Get one AcademicTerm
     * const academicTerm = await prisma.academicTerm.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends AcademicTermFindFirstOrThrowArgs>(args?: SelectSubset<T, AcademicTermFindFirstOrThrowArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more AcademicTerms that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicTermFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all AcademicTerms
     * const academicTerms = await prisma.academicTerm.findMany()
     * 
     * // Get first 10 AcademicTerms
     * const academicTerms = await prisma.academicTerm.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const academicTermWithIdOnly = await prisma.academicTerm.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends AcademicTermFindManyArgs>(args?: SelectSubset<T, AcademicTermFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a AcademicTerm.
     * @param {AcademicTermCreateArgs} args - Arguments to create a AcademicTerm.
     * @example
     * // Create one AcademicTerm
     * const AcademicTerm = await prisma.academicTerm.create({
     *   data: {
     *     // ... data to create a AcademicTerm
     *   }
     * })
     * 
     */
    create<T extends AcademicTermCreateArgs>(args: SelectSubset<T, AcademicTermCreateArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many AcademicTerms.
     * @param {AcademicTermCreateManyArgs} args - Arguments to create many AcademicTerms.
     * @example
     * // Create many AcademicTerms
     * const academicTerm = await prisma.academicTerm.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends AcademicTermCreateManyArgs>(args?: SelectSubset<T, AcademicTermCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many AcademicTerms and returns the data saved in the database.
     * @param {AcademicTermCreateManyAndReturnArgs} args - Arguments to create many AcademicTerms.
     * @example
     * // Create many AcademicTerms
     * const academicTerm = await prisma.academicTerm.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many AcademicTerms and only return the `id`
     * const academicTermWithIdOnly = await prisma.academicTerm.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends AcademicTermCreateManyAndReturnArgs>(args?: SelectSubset<T, AcademicTermCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a AcademicTerm.
     * @param {AcademicTermDeleteArgs} args - Arguments to delete one AcademicTerm.
     * @example
     * // Delete one AcademicTerm
     * const AcademicTerm = await prisma.academicTerm.delete({
     *   where: {
     *     // ... filter to delete one AcademicTerm
     *   }
     * })
     * 
     */
    delete<T extends AcademicTermDeleteArgs>(args: SelectSubset<T, AcademicTermDeleteArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one AcademicTerm.
     * @param {AcademicTermUpdateArgs} args - Arguments to update one AcademicTerm.
     * @example
     * // Update one AcademicTerm
     * const academicTerm = await prisma.academicTerm.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends AcademicTermUpdateArgs>(args: SelectSubset<T, AcademicTermUpdateArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more AcademicTerms.
     * @param {AcademicTermDeleteManyArgs} args - Arguments to filter AcademicTerms to delete.
     * @example
     * // Delete a few AcademicTerms
     * const { count } = await prisma.academicTerm.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends AcademicTermDeleteManyArgs>(args?: SelectSubset<T, AcademicTermDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AcademicTerms.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicTermUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many AcademicTerms
     * const academicTerm = await prisma.academicTerm.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends AcademicTermUpdateManyArgs>(args: SelectSubset<T, AcademicTermUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AcademicTerms and returns the data updated in the database.
     * @param {AcademicTermUpdateManyAndReturnArgs} args - Arguments to update many AcademicTerms.
     * @example
     * // Update many AcademicTerms
     * const academicTerm = await prisma.academicTerm.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more AcademicTerms and only return the `id`
     * const academicTermWithIdOnly = await prisma.academicTerm.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends AcademicTermUpdateManyAndReturnArgs>(args: SelectSubset<T, AcademicTermUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one AcademicTerm.
     * @param {AcademicTermUpsertArgs} args - Arguments to update or create a AcademicTerm.
     * @example
     * // Update or create a AcademicTerm
     * const academicTerm = await prisma.academicTerm.upsert({
     *   create: {
     *     // ... data to create a AcademicTerm
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the AcademicTerm we want to update
     *   }
     * })
     */
    upsert<T extends AcademicTermUpsertArgs>(args: SelectSubset<T, AcademicTermUpsertArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of AcademicTerms.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicTermCountArgs} args - Arguments to filter AcademicTerms to count.
     * @example
     * // Count the number of AcademicTerms
     * const count = await prisma.academicTerm.count({
     *   where: {
     *     // ... the filter for the AcademicTerms we want to count
     *   }
     * })
    **/
    count<T extends AcademicTermCountArgs>(
      args?: Subset<T, AcademicTermCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], AcademicTermCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a AcademicTerm.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicTermAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends AcademicTermAggregateArgs>(args: Subset<T, AcademicTermAggregateArgs>): Prisma.PrismaPromise<GetAcademicTermAggregateType<T>>

    /**
     * Group by AcademicTerm.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AcademicTermGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends AcademicTermGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: AcademicTermGroupByArgs['orderBy'] }
        : { orderBy?: AcademicTermGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, AcademicTermGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetAcademicTermGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the AcademicTerm model
   */
  readonly fields: AcademicTermFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for AcademicTerm.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__AcademicTermClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    school<T extends SchoolDefaultArgs<ExtArgs> = {}>(args?: Subset<T, SchoolDefaultArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    session<T extends AcademicSessionDefaultArgs<ExtArgs> = {}>(args?: Subset<T, AcademicSessionDefaultArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    scores<T extends AcademicTerm$scoresArgs<ExtArgs> = {}>(args?: Subset<T, AcademicTerm$scoresArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the AcademicTerm model
   */
  interface AcademicTermFieldRefs {
    readonly id: FieldRef<"AcademicTerm", 'String'>
    readonly name: FieldRef<"AcademicTerm", 'String'>
    readonly startDate: FieldRef<"AcademicTerm", 'DateTime'>
    readonly endDate: FieldRef<"AcademicTerm", 'DateTime'>
    readonly isActive: FieldRef<"AcademicTerm", 'Boolean'>
    readonly schoolId: FieldRef<"AcademicTerm", 'String'>
    readonly sessionId: FieldRef<"AcademicTerm", 'String'>
    readonly createdAt: FieldRef<"AcademicTerm", 'DateTime'>
    readonly updatedAt: FieldRef<"AcademicTerm", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * AcademicTerm findUnique
   */
  export type AcademicTermFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * Filter, which AcademicTerm to fetch.
     */
    where: AcademicTermWhereUniqueInput
  }

  /**
   * AcademicTerm findUniqueOrThrow
   */
  export type AcademicTermFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * Filter, which AcademicTerm to fetch.
     */
    where: AcademicTermWhereUniqueInput
  }

  /**
   * AcademicTerm findFirst
   */
  export type AcademicTermFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * Filter, which AcademicTerm to fetch.
     */
    where?: AcademicTermWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicTerms to fetch.
     */
    orderBy?: AcademicTermOrderByWithRelationInput | AcademicTermOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AcademicTerms.
     */
    cursor?: AcademicTermWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicTerms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicTerms.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AcademicTerms.
     */
    distinct?: AcademicTermScalarFieldEnum | AcademicTermScalarFieldEnum[]
  }

  /**
   * AcademicTerm findFirstOrThrow
   */
  export type AcademicTermFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * Filter, which AcademicTerm to fetch.
     */
    where?: AcademicTermWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicTerms to fetch.
     */
    orderBy?: AcademicTermOrderByWithRelationInput | AcademicTermOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AcademicTerms.
     */
    cursor?: AcademicTermWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicTerms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicTerms.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AcademicTerms.
     */
    distinct?: AcademicTermScalarFieldEnum | AcademicTermScalarFieldEnum[]
  }

  /**
   * AcademicTerm findMany
   */
  export type AcademicTermFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * Filter, which AcademicTerms to fetch.
     */
    where?: AcademicTermWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AcademicTerms to fetch.
     */
    orderBy?: AcademicTermOrderByWithRelationInput | AcademicTermOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing AcademicTerms.
     */
    cursor?: AcademicTermWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AcademicTerms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AcademicTerms.
     */
    skip?: number
    distinct?: AcademicTermScalarFieldEnum | AcademicTermScalarFieldEnum[]
  }

  /**
   * AcademicTerm create
   */
  export type AcademicTermCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * The data needed to create a AcademicTerm.
     */
    data: XOR<AcademicTermCreateInput, AcademicTermUncheckedCreateInput>
  }

  /**
   * AcademicTerm createMany
   */
  export type AcademicTermCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many AcademicTerms.
     */
    data: AcademicTermCreateManyInput | AcademicTermCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * AcademicTerm createManyAndReturn
   */
  export type AcademicTermCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * The data used to create many AcademicTerms.
     */
    data: AcademicTermCreateManyInput | AcademicTermCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * AcademicTerm update
   */
  export type AcademicTermUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * The data needed to update a AcademicTerm.
     */
    data: XOR<AcademicTermUpdateInput, AcademicTermUncheckedUpdateInput>
    /**
     * Choose, which AcademicTerm to update.
     */
    where: AcademicTermWhereUniqueInput
  }

  /**
   * AcademicTerm updateMany
   */
  export type AcademicTermUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update AcademicTerms.
     */
    data: XOR<AcademicTermUpdateManyMutationInput, AcademicTermUncheckedUpdateManyInput>
    /**
     * Filter which AcademicTerms to update
     */
    where?: AcademicTermWhereInput
    /**
     * Limit how many AcademicTerms to update.
     */
    limit?: number
  }

  /**
   * AcademicTerm updateManyAndReturn
   */
  export type AcademicTermUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * The data used to update AcademicTerms.
     */
    data: XOR<AcademicTermUpdateManyMutationInput, AcademicTermUncheckedUpdateManyInput>
    /**
     * Filter which AcademicTerms to update
     */
    where?: AcademicTermWhereInput
    /**
     * Limit how many AcademicTerms to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * AcademicTerm upsert
   */
  export type AcademicTermUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * The filter to search for the AcademicTerm to update in case it exists.
     */
    where: AcademicTermWhereUniqueInput
    /**
     * In case the AcademicTerm found by the `where` argument doesn't exist, create a new AcademicTerm with this data.
     */
    create: XOR<AcademicTermCreateInput, AcademicTermUncheckedCreateInput>
    /**
     * In case the AcademicTerm was found with the provided `where` argument, update it with this data.
     */
    update: XOR<AcademicTermUpdateInput, AcademicTermUncheckedUpdateInput>
  }

  /**
   * AcademicTerm delete
   */
  export type AcademicTermDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
    /**
     * Filter which AcademicTerm to delete.
     */
    where: AcademicTermWhereUniqueInput
  }

  /**
   * AcademicTerm deleteMany
   */
  export type AcademicTermDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AcademicTerms to delete
     */
    where?: AcademicTermWhereInput
    /**
     * Limit how many AcademicTerms to delete.
     */
    limit?: number
  }

  /**
   * AcademicTerm.scores
   */
  export type AcademicTerm$scoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    where?: ScoreWhereInput
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    cursor?: ScoreWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ScoreScalarFieldEnum | ScoreScalarFieldEnum[]
  }

  /**
   * AcademicTerm without action
   */
  export type AcademicTermDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AcademicTerm
     */
    select?: AcademicTermSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AcademicTerm
     */
    omit?: AcademicTermOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AcademicTermInclude<ExtArgs> | null
  }


  /**
   * Model Class
   */

  export type AggregateClass = {
    _count: ClassCountAggregateOutputType | null
    _min: ClassMinAggregateOutputType | null
    _max: ClassMaxAggregateOutputType | null
  }

  export type ClassMinAggregateOutputType = {
    id: string | null
    name: string | null
    schoolId: string | null
    status: string | null
  }

  export type ClassMaxAggregateOutputType = {
    id: string | null
    name: string | null
    schoolId: string | null
    status: string | null
  }

  export type ClassCountAggregateOutputType = {
    id: number
    name: number
    schoolId: number
    status: number
    _all: number
  }


  export type ClassMinAggregateInputType = {
    id?: true
    name?: true
    schoolId?: true
    status?: true
  }

  export type ClassMaxAggregateInputType = {
    id?: true
    name?: true
    schoolId?: true
    status?: true
  }

  export type ClassCountAggregateInputType = {
    id?: true
    name?: true
    schoolId?: true
    status?: true
    _all?: true
  }

  export type ClassAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Class to aggregate.
     */
    where?: ClassWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Classes to fetch.
     */
    orderBy?: ClassOrderByWithRelationInput | ClassOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: ClassWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Classes from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Classes.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Classes
    **/
    _count?: true | ClassCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: ClassMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: ClassMaxAggregateInputType
  }

  export type GetClassAggregateType<T extends ClassAggregateArgs> = {
        [P in keyof T & keyof AggregateClass]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateClass[P]>
      : GetScalarType<T[P], AggregateClass[P]>
  }




  export type ClassGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassWhereInput
    orderBy?: ClassOrderByWithAggregationInput | ClassOrderByWithAggregationInput[]
    by: ClassScalarFieldEnum[] | ClassScalarFieldEnum
    having?: ClassScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: ClassCountAggregateInputType | true
    _min?: ClassMinAggregateInputType
    _max?: ClassMaxAggregateInputType
  }

  export type ClassGroupByOutputType = {
    id: string
    name: string
    schoolId: string
    status: string
    _count: ClassCountAggregateOutputType | null
    _min: ClassMinAggregateOutputType | null
    _max: ClassMaxAggregateOutputType | null
  }

  type GetClassGroupByPayload<T extends ClassGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<ClassGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof ClassGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], ClassGroupByOutputType[P]>
            : GetScalarType<T[P], ClassGroupByOutputType[P]>
        }
      >
    >


  export type ClassSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    schoolId?: boolean
    status?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    students?: boolean | Class$studentsArgs<ExtArgs>
    arms?: boolean | Class$armsArgs<ExtArgs>
    subjects?: boolean | Class$subjectsArgs<ExtArgs>
    subjectAssignments?: boolean | Class$subjectAssignmentsArgs<ExtArgs>
    classTeachers?: boolean | Class$classTeachersArgs<ExtArgs>
    _count?: boolean | ClassCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["class"]>

  export type ClassSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    schoolId?: boolean
    status?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["class"]>

  export type ClassSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    schoolId?: boolean
    status?: boolean
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["class"]>

  export type ClassSelectScalar = {
    id?: boolean
    name?: boolean
    schoolId?: boolean
    status?: boolean
  }

  export type ClassOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "name" | "schoolId" | "status", ExtArgs["result"]["class"]>
  export type ClassInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
    students?: boolean | Class$studentsArgs<ExtArgs>
    arms?: boolean | Class$armsArgs<ExtArgs>
    subjects?: boolean | Class$subjectsArgs<ExtArgs>
    subjectAssignments?: boolean | Class$subjectAssignmentsArgs<ExtArgs>
    classTeachers?: boolean | Class$classTeachersArgs<ExtArgs>
    _count?: boolean | ClassCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type ClassIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }
  export type ClassIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    school?: boolean | SchoolDefaultArgs<ExtArgs>
  }

  export type $ClassPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Class"
    objects: {
      school: Prisma.$SchoolPayload<ExtArgs>
      students: Prisma.$StudentProfilePayload<ExtArgs>[]
      arms: Prisma.$ClassArmPayload<ExtArgs>[]
      subjects: Prisma.$SubjectPayload<ExtArgs>[]
      subjectAssignments: Prisma.$TeacherSubjectPayload<ExtArgs>[]
      classTeachers: Prisma.$ClassTeacherPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      name: string
      schoolId: string
      status: string
    }, ExtArgs["result"]["class"]>
    composites: {}
  }

  type ClassGetPayload<S extends boolean | null | undefined | ClassDefaultArgs> = $Result.GetResult<Prisma.$ClassPayload, S>

  type ClassCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<ClassFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: ClassCountAggregateInputType | true
    }

  export interface ClassDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Class'], meta: { name: 'Class' } }
    /**
     * Find zero or one Class that matches the filter.
     * @param {ClassFindUniqueArgs} args - Arguments to find a Class
     * @example
     * // Get one Class
     * const class = await prisma.class.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends ClassFindUniqueArgs>(args: SelectSubset<T, ClassFindUniqueArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one Class that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {ClassFindUniqueOrThrowArgs} args - Arguments to find a Class
     * @example
     * // Get one Class
     * const class = await prisma.class.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends ClassFindUniqueOrThrowArgs>(args: SelectSubset<T, ClassFindUniqueOrThrowArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Class that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassFindFirstArgs} args - Arguments to find a Class
     * @example
     * // Get one Class
     * const class = await prisma.class.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends ClassFindFirstArgs>(args?: SelectSubset<T, ClassFindFirstArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Class that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassFindFirstOrThrowArgs} args - Arguments to find a Class
     * @example
     * // Get one Class
     * const class = await prisma.class.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends ClassFindFirstOrThrowArgs>(args?: SelectSubset<T, ClassFindFirstOrThrowArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Classes that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Classes
     * const classes = await prisma.class.findMany()
     * 
     * // Get first 10 Classes
     * const classes = await prisma.class.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const classWithIdOnly = await prisma.class.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends ClassFindManyArgs>(args?: SelectSubset<T, ClassFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a Class.
     * @param {ClassCreateArgs} args - Arguments to create a Class.
     * @example
     * // Create one Class
     * const Class = await prisma.class.create({
     *   data: {
     *     // ... data to create a Class
     *   }
     * })
     * 
     */
    create<T extends ClassCreateArgs>(args: SelectSubset<T, ClassCreateArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Classes.
     * @param {ClassCreateManyArgs} args - Arguments to create many Classes.
     * @example
     * // Create many Classes
     * const class = await prisma.class.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends ClassCreateManyArgs>(args?: SelectSubset<T, ClassCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Classes and returns the data saved in the database.
     * @param {ClassCreateManyAndReturnArgs} args - Arguments to create many Classes.
     * @example
     * // Create many Classes
     * const class = await prisma.class.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Classes and only return the `id`
     * const classWithIdOnly = await prisma.class.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends ClassCreateManyAndReturnArgs>(args?: SelectSubset<T, ClassCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a Class.
     * @param {ClassDeleteArgs} args - Arguments to delete one Class.
     * @example
     * // Delete one Class
     * const Class = await prisma.class.delete({
     *   where: {
     *     // ... filter to delete one Class
     *   }
     * })
     * 
     */
    delete<T extends ClassDeleteArgs>(args: SelectSubset<T, ClassDeleteArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one Class.
     * @param {ClassUpdateArgs} args - Arguments to update one Class.
     * @example
     * // Update one Class
     * const class = await prisma.class.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends ClassUpdateArgs>(args: SelectSubset<T, ClassUpdateArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Classes.
     * @param {ClassDeleteManyArgs} args - Arguments to filter Classes to delete.
     * @example
     * // Delete a few Classes
     * const { count } = await prisma.class.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends ClassDeleteManyArgs>(args?: SelectSubset<T, ClassDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Classes.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Classes
     * const class = await prisma.class.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends ClassUpdateManyArgs>(args: SelectSubset<T, ClassUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Classes and returns the data updated in the database.
     * @param {ClassUpdateManyAndReturnArgs} args - Arguments to update many Classes.
     * @example
     * // Update many Classes
     * const class = await prisma.class.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Classes and only return the `id`
     * const classWithIdOnly = await prisma.class.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends ClassUpdateManyAndReturnArgs>(args: SelectSubset<T, ClassUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one Class.
     * @param {ClassUpsertArgs} args - Arguments to update or create a Class.
     * @example
     * // Update or create a Class
     * const class = await prisma.class.upsert({
     *   create: {
     *     // ... data to create a Class
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Class we want to update
     *   }
     * })
     */
    upsert<T extends ClassUpsertArgs>(args: SelectSubset<T, ClassUpsertArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Classes.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassCountArgs} args - Arguments to filter Classes to count.
     * @example
     * // Count the number of Classes
     * const count = await prisma.class.count({
     *   where: {
     *     // ... the filter for the Classes we want to count
     *   }
     * })
    **/
    count<T extends ClassCountArgs>(
      args?: Subset<T, ClassCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], ClassCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Class.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends ClassAggregateArgs>(args: Subset<T, ClassAggregateArgs>): Prisma.PrismaPromise<GetClassAggregateType<T>>

    /**
     * Group by Class.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends ClassGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: ClassGroupByArgs['orderBy'] }
        : { orderBy?: ClassGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, ClassGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetClassGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Class model
   */
  readonly fields: ClassFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Class.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__ClassClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    school<T extends SchoolDefaultArgs<ExtArgs> = {}>(args?: Subset<T, SchoolDefaultArgs<ExtArgs>>): Prisma__SchoolClient<$Result.GetResult<Prisma.$SchoolPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    students<T extends Class$studentsArgs<ExtArgs> = {}>(args?: Subset<T, Class$studentsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    arms<T extends Class$armsArgs<ExtArgs> = {}>(args?: Subset<T, Class$armsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    subjects<T extends Class$subjectsArgs<ExtArgs> = {}>(args?: Subset<T, Class$subjectsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    subjectAssignments<T extends Class$subjectAssignmentsArgs<ExtArgs> = {}>(args?: Subset<T, Class$subjectAssignmentsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    classTeachers<T extends Class$classTeachersArgs<ExtArgs> = {}>(args?: Subset<T, Class$classTeachersArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Class model
   */
  interface ClassFieldRefs {
    readonly id: FieldRef<"Class", 'String'>
    readonly name: FieldRef<"Class", 'String'>
    readonly schoolId: FieldRef<"Class", 'String'>
    readonly status: FieldRef<"Class", 'String'>
  }
    

  // Custom InputTypes
  /**
   * Class findUnique
   */
  export type ClassFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * Filter, which Class to fetch.
     */
    where: ClassWhereUniqueInput
  }

  /**
   * Class findUniqueOrThrow
   */
  export type ClassFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * Filter, which Class to fetch.
     */
    where: ClassWhereUniqueInput
  }

  /**
   * Class findFirst
   */
  export type ClassFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * Filter, which Class to fetch.
     */
    where?: ClassWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Classes to fetch.
     */
    orderBy?: ClassOrderByWithRelationInput | ClassOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Classes.
     */
    cursor?: ClassWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Classes from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Classes.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Classes.
     */
    distinct?: ClassScalarFieldEnum | ClassScalarFieldEnum[]
  }

  /**
   * Class findFirstOrThrow
   */
  export type ClassFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * Filter, which Class to fetch.
     */
    where?: ClassWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Classes to fetch.
     */
    orderBy?: ClassOrderByWithRelationInput | ClassOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Classes.
     */
    cursor?: ClassWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Classes from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Classes.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Classes.
     */
    distinct?: ClassScalarFieldEnum | ClassScalarFieldEnum[]
  }

  /**
   * Class findMany
   */
  export type ClassFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * Filter, which Classes to fetch.
     */
    where?: ClassWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Classes to fetch.
     */
    orderBy?: ClassOrderByWithRelationInput | ClassOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Classes.
     */
    cursor?: ClassWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Classes from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Classes.
     */
    skip?: number
    distinct?: ClassScalarFieldEnum | ClassScalarFieldEnum[]
  }

  /**
   * Class create
   */
  export type ClassCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * The data needed to create a Class.
     */
    data: XOR<ClassCreateInput, ClassUncheckedCreateInput>
  }

  /**
   * Class createMany
   */
  export type ClassCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Classes.
     */
    data: ClassCreateManyInput | ClassCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Class createManyAndReturn
   */
  export type ClassCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * The data used to create many Classes.
     */
    data: ClassCreateManyInput | ClassCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * Class update
   */
  export type ClassUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * The data needed to update a Class.
     */
    data: XOR<ClassUpdateInput, ClassUncheckedUpdateInput>
    /**
     * Choose, which Class to update.
     */
    where: ClassWhereUniqueInput
  }

  /**
   * Class updateMany
   */
  export type ClassUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Classes.
     */
    data: XOR<ClassUpdateManyMutationInput, ClassUncheckedUpdateManyInput>
    /**
     * Filter which Classes to update
     */
    where?: ClassWhereInput
    /**
     * Limit how many Classes to update.
     */
    limit?: number
  }

  /**
   * Class updateManyAndReturn
   */
  export type ClassUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * The data used to update Classes.
     */
    data: XOR<ClassUpdateManyMutationInput, ClassUncheckedUpdateManyInput>
    /**
     * Filter which Classes to update
     */
    where?: ClassWhereInput
    /**
     * Limit how many Classes to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * Class upsert
   */
  export type ClassUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * The filter to search for the Class to update in case it exists.
     */
    where: ClassWhereUniqueInput
    /**
     * In case the Class found by the `where` argument doesn't exist, create a new Class with this data.
     */
    create: XOR<ClassCreateInput, ClassUncheckedCreateInput>
    /**
     * In case the Class was found with the provided `where` argument, update it with this data.
     */
    update: XOR<ClassUpdateInput, ClassUncheckedUpdateInput>
  }

  /**
   * Class delete
   */
  export type ClassDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
    /**
     * Filter which Class to delete.
     */
    where: ClassWhereUniqueInput
  }

  /**
   * Class deleteMany
   */
  export type ClassDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Classes to delete
     */
    where?: ClassWhereInput
    /**
     * Limit how many Classes to delete.
     */
    limit?: number
  }

  /**
   * Class.students
   */
  export type Class$studentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    where?: StudentProfileWhereInput
    orderBy?: StudentProfileOrderByWithRelationInput | StudentProfileOrderByWithRelationInput[]
    cursor?: StudentProfileWhereUniqueInput
    take?: number
    skip?: number
    distinct?: StudentProfileScalarFieldEnum | StudentProfileScalarFieldEnum[]
  }

  /**
   * Class.arms
   */
  export type Class$armsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    where?: ClassArmWhereInput
    orderBy?: ClassArmOrderByWithRelationInput | ClassArmOrderByWithRelationInput[]
    cursor?: ClassArmWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ClassArmScalarFieldEnum | ClassArmScalarFieldEnum[]
  }

  /**
   * Class.subjects
   */
  export type Class$subjectsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    where?: SubjectWhereInput
    orderBy?: SubjectOrderByWithRelationInput | SubjectOrderByWithRelationInput[]
    cursor?: SubjectWhereUniqueInput
    take?: number
    skip?: number
    distinct?: SubjectScalarFieldEnum | SubjectScalarFieldEnum[]
  }

  /**
   * Class.subjectAssignments
   */
  export type Class$subjectAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    where?: TeacherSubjectWhereInput
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    cursor?: TeacherSubjectWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TeacherSubjectScalarFieldEnum | TeacherSubjectScalarFieldEnum[]
  }

  /**
   * Class.classTeachers
   */
  export type Class$classTeachersArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    where?: ClassTeacherWhereInput
    orderBy?: ClassTeacherOrderByWithRelationInput | ClassTeacherOrderByWithRelationInput[]
    cursor?: ClassTeacherWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ClassTeacherScalarFieldEnum | ClassTeacherScalarFieldEnum[]
  }

  /**
   * Class without action
   */
  export type ClassDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Class
     */
    select?: ClassSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Class
     */
    omit?: ClassOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassInclude<ExtArgs> | null
  }


  /**
   * Model ClassArm
   */

  export type AggregateClassArm = {
    _count: ClassArmCountAggregateOutputType | null
    _min: ClassArmMinAggregateOutputType | null
    _max: ClassArmMaxAggregateOutputType | null
  }

  export type ClassArmMinAggregateOutputType = {
    id: string | null
    name: string | null
    classId: string | null
  }

  export type ClassArmMaxAggregateOutputType = {
    id: string | null
    name: string | null
    classId: string | null
  }

  export type ClassArmCountAggregateOutputType = {
    id: number
    name: number
    classId: number
    _all: number
  }


  export type ClassArmMinAggregateInputType = {
    id?: true
    name?: true
    classId?: true
  }

  export type ClassArmMaxAggregateInputType = {
    id?: true
    name?: true
    classId?: true
  }

  export type ClassArmCountAggregateInputType = {
    id?: true
    name?: true
    classId?: true
    _all?: true
  }

  export type ClassArmAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ClassArm to aggregate.
     */
    where?: ClassArmWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassArms to fetch.
     */
    orderBy?: ClassArmOrderByWithRelationInput | ClassArmOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: ClassArmWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassArms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassArms.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned ClassArms
    **/
    _count?: true | ClassArmCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: ClassArmMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: ClassArmMaxAggregateInputType
  }

  export type GetClassArmAggregateType<T extends ClassArmAggregateArgs> = {
        [P in keyof T & keyof AggregateClassArm]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateClassArm[P]>
      : GetScalarType<T[P], AggregateClassArm[P]>
  }




  export type ClassArmGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ClassArmWhereInput
    orderBy?: ClassArmOrderByWithAggregationInput | ClassArmOrderByWithAggregationInput[]
    by: ClassArmScalarFieldEnum[] | ClassArmScalarFieldEnum
    having?: ClassArmScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: ClassArmCountAggregateInputType | true
    _min?: ClassArmMinAggregateInputType
    _max?: ClassArmMaxAggregateInputType
  }

  export type ClassArmGroupByOutputType = {
    id: string
    name: string
    classId: string
    _count: ClassArmCountAggregateOutputType | null
    _min: ClassArmMinAggregateOutputType | null
    _max: ClassArmMaxAggregateOutputType | null
  }

  type GetClassArmGroupByPayload<T extends ClassArmGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<ClassArmGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof ClassArmGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], ClassArmGroupByOutputType[P]>
            : GetScalarType<T[P], ClassArmGroupByOutputType[P]>
        }
      >
    >


  export type ClassArmSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    classId?: boolean
    class?: boolean | ClassDefaultArgs<ExtArgs>
    students?: boolean | ClassArm$studentsArgs<ExtArgs>
    subjects?: boolean | ClassArm$subjectsArgs<ExtArgs>
    subjectAssignments?: boolean | ClassArm$subjectAssignmentsArgs<ExtArgs>
    classTeachers?: boolean | ClassArm$classTeachersArgs<ExtArgs>
    _count?: boolean | ClassArmCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["classArm"]>

  export type ClassArmSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    classId?: boolean
    class?: boolean | ClassDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["classArm"]>

  export type ClassArmSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    classId?: boolean
    class?: boolean | ClassDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["classArm"]>

  export type ClassArmSelectScalar = {
    id?: boolean
    name?: boolean
    classId?: boolean
  }

  export type ClassArmOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "name" | "classId", ExtArgs["result"]["classArm"]>
  export type ClassArmInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    class?: boolean | ClassDefaultArgs<ExtArgs>
    students?: boolean | ClassArm$studentsArgs<ExtArgs>
    subjects?: boolean | ClassArm$subjectsArgs<ExtArgs>
    subjectAssignments?: boolean | ClassArm$subjectAssignmentsArgs<ExtArgs>
    classTeachers?: boolean | ClassArm$classTeachersArgs<ExtArgs>
    _count?: boolean | ClassArmCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type ClassArmIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    class?: boolean | ClassDefaultArgs<ExtArgs>
  }
  export type ClassArmIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    class?: boolean | ClassDefaultArgs<ExtArgs>
  }

  export type $ClassArmPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "ClassArm"
    objects: {
      class: Prisma.$ClassPayload<ExtArgs>
      students: Prisma.$StudentProfilePayload<ExtArgs>[]
      subjects: Prisma.$SubjectPayload<ExtArgs>[]
      subjectAssignments: Prisma.$TeacherSubjectPayload<ExtArgs>[]
      classTeachers: Prisma.$ClassTeacherPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      name: string
      classId: string
    }, ExtArgs["result"]["classArm"]>
    composites: {}
  }

  type ClassArmGetPayload<S extends boolean | null | undefined | ClassArmDefaultArgs> = $Result.GetResult<Prisma.$ClassArmPayload, S>

  type ClassArmCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<ClassArmFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: ClassArmCountAggregateInputType | true
    }

  export interface ClassArmDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['ClassArm'], meta: { name: 'ClassArm' } }
    /**
     * Find zero or one ClassArm that matches the filter.
     * @param {ClassArmFindUniqueArgs} args - Arguments to find a ClassArm
     * @example
     * // Get one ClassArm
     * const classArm = await prisma.classArm.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends ClassArmFindUniqueArgs>(args: SelectSubset<T, ClassArmFindUniqueArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one ClassArm that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {ClassArmFindUniqueOrThrowArgs} args - Arguments to find a ClassArm
     * @example
     * // Get one ClassArm
     * const classArm = await prisma.classArm.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends ClassArmFindUniqueOrThrowArgs>(args: SelectSubset<T, ClassArmFindUniqueOrThrowArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first ClassArm that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassArmFindFirstArgs} args - Arguments to find a ClassArm
     * @example
     * // Get one ClassArm
     * const classArm = await prisma.classArm.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends ClassArmFindFirstArgs>(args?: SelectSubset<T, ClassArmFindFirstArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first ClassArm that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassArmFindFirstOrThrowArgs} args - Arguments to find a ClassArm
     * @example
     * // Get one ClassArm
     * const classArm = await prisma.classArm.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends ClassArmFindFirstOrThrowArgs>(args?: SelectSubset<T, ClassArmFindFirstOrThrowArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more ClassArms that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassArmFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all ClassArms
     * const classArms = await prisma.classArm.findMany()
     * 
     * // Get first 10 ClassArms
     * const classArms = await prisma.classArm.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const classArmWithIdOnly = await prisma.classArm.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends ClassArmFindManyArgs>(args?: SelectSubset<T, ClassArmFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a ClassArm.
     * @param {ClassArmCreateArgs} args - Arguments to create a ClassArm.
     * @example
     * // Create one ClassArm
     * const ClassArm = await prisma.classArm.create({
     *   data: {
     *     // ... data to create a ClassArm
     *   }
     * })
     * 
     */
    create<T extends ClassArmCreateArgs>(args: SelectSubset<T, ClassArmCreateArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many ClassArms.
     * @param {ClassArmCreateManyArgs} args - Arguments to create many ClassArms.
     * @example
     * // Create many ClassArms
     * const classArm = await prisma.classArm.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends ClassArmCreateManyArgs>(args?: SelectSubset<T, ClassArmCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many ClassArms and returns the data saved in the database.
     * @param {ClassArmCreateManyAndReturnArgs} args - Arguments to create many ClassArms.
     * @example
     * // Create many ClassArms
     * const classArm = await prisma.classArm.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many ClassArms and only return the `id`
     * const classArmWithIdOnly = await prisma.classArm.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends ClassArmCreateManyAndReturnArgs>(args?: SelectSubset<T, ClassArmCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a ClassArm.
     * @param {ClassArmDeleteArgs} args - Arguments to delete one ClassArm.
     * @example
     * // Delete one ClassArm
     * const ClassArm = await prisma.classArm.delete({
     *   where: {
     *     // ... filter to delete one ClassArm
     *   }
     * })
     * 
     */
    delete<T extends ClassArmDeleteArgs>(args: SelectSubset<T, ClassArmDeleteArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one ClassArm.
     * @param {ClassArmUpdateArgs} args - Arguments to update one ClassArm.
     * @example
     * // Update one ClassArm
     * const classArm = await prisma.classArm.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends ClassArmUpdateArgs>(args: SelectSubset<T, ClassArmUpdateArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more ClassArms.
     * @param {ClassArmDeleteManyArgs} args - Arguments to filter ClassArms to delete.
     * @example
     * // Delete a few ClassArms
     * const { count } = await prisma.classArm.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends ClassArmDeleteManyArgs>(args?: SelectSubset<T, ClassArmDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more ClassArms.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassArmUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many ClassArms
     * const classArm = await prisma.classArm.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends ClassArmUpdateManyArgs>(args: SelectSubset<T, ClassArmUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more ClassArms and returns the data updated in the database.
     * @param {ClassArmUpdateManyAndReturnArgs} args - Arguments to update many ClassArms.
     * @example
     * // Update many ClassArms
     * const classArm = await prisma.classArm.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more ClassArms and only return the `id`
     * const classArmWithIdOnly = await prisma.classArm.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends ClassArmUpdateManyAndReturnArgs>(args: SelectSubset<T, ClassArmUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one ClassArm.
     * @param {ClassArmUpsertArgs} args - Arguments to update or create a ClassArm.
     * @example
     * // Update or create a ClassArm
     * const classArm = await prisma.classArm.upsert({
     *   create: {
     *     // ... data to create a ClassArm
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the ClassArm we want to update
     *   }
     * })
     */
    upsert<T extends ClassArmUpsertArgs>(args: SelectSubset<T, ClassArmUpsertArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of ClassArms.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassArmCountArgs} args - Arguments to filter ClassArms to count.
     * @example
     * // Count the number of ClassArms
     * const count = await prisma.classArm.count({
     *   where: {
     *     // ... the filter for the ClassArms we want to count
     *   }
     * })
    **/
    count<T extends ClassArmCountArgs>(
      args?: Subset<T, ClassArmCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], ClassArmCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a ClassArm.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassArmAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends ClassArmAggregateArgs>(args: Subset<T, ClassArmAggregateArgs>): Prisma.PrismaPromise<GetClassArmAggregateType<T>>

    /**
     * Group by ClassArm.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ClassArmGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends ClassArmGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: ClassArmGroupByArgs['orderBy'] }
        : { orderBy?: ClassArmGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, ClassArmGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetClassArmGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the ClassArm model
   */
  readonly fields: ClassArmFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for ClassArm.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__ClassArmClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    class<T extends ClassDefaultArgs<ExtArgs> = {}>(args?: Subset<T, ClassDefaultArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    students<T extends ClassArm$studentsArgs<ExtArgs> = {}>(args?: Subset<T, ClassArm$studentsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    subjects<T extends ClassArm$subjectsArgs<ExtArgs> = {}>(args?: Subset<T, ClassArm$subjectsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    subjectAssignments<T extends ClassArm$subjectAssignmentsArgs<ExtArgs> = {}>(args?: Subset<T, ClassArm$subjectAssignmentsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    classTeachers<T extends ClassArm$classTeachersArgs<ExtArgs> = {}>(args?: Subset<T, ClassArm$classTeachersArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ClassTeacherPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the ClassArm model
   */
  interface ClassArmFieldRefs {
    readonly id: FieldRef<"ClassArm", 'String'>
    readonly name: FieldRef<"ClassArm", 'String'>
    readonly classId: FieldRef<"ClassArm", 'String'>
  }
    

  // Custom InputTypes
  /**
   * ClassArm findUnique
   */
  export type ClassArmFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * Filter, which ClassArm to fetch.
     */
    where: ClassArmWhereUniqueInput
  }

  /**
   * ClassArm findUniqueOrThrow
   */
  export type ClassArmFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * Filter, which ClassArm to fetch.
     */
    where: ClassArmWhereUniqueInput
  }

  /**
   * ClassArm findFirst
   */
  export type ClassArmFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * Filter, which ClassArm to fetch.
     */
    where?: ClassArmWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassArms to fetch.
     */
    orderBy?: ClassArmOrderByWithRelationInput | ClassArmOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ClassArms.
     */
    cursor?: ClassArmWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassArms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassArms.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ClassArms.
     */
    distinct?: ClassArmScalarFieldEnum | ClassArmScalarFieldEnum[]
  }

  /**
   * ClassArm findFirstOrThrow
   */
  export type ClassArmFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * Filter, which ClassArm to fetch.
     */
    where?: ClassArmWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassArms to fetch.
     */
    orderBy?: ClassArmOrderByWithRelationInput | ClassArmOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ClassArms.
     */
    cursor?: ClassArmWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassArms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassArms.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ClassArms.
     */
    distinct?: ClassArmScalarFieldEnum | ClassArmScalarFieldEnum[]
  }

  /**
   * ClassArm findMany
   */
  export type ClassArmFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * Filter, which ClassArms to fetch.
     */
    where?: ClassArmWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ClassArms to fetch.
     */
    orderBy?: ClassArmOrderByWithRelationInput | ClassArmOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing ClassArms.
     */
    cursor?: ClassArmWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ClassArms from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ClassArms.
     */
    skip?: number
    distinct?: ClassArmScalarFieldEnum | ClassArmScalarFieldEnum[]
  }

  /**
   * ClassArm create
   */
  export type ClassArmCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * The data needed to create a ClassArm.
     */
    data: XOR<ClassArmCreateInput, ClassArmUncheckedCreateInput>
  }

  /**
   * ClassArm createMany
   */
  export type ClassArmCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many ClassArms.
     */
    data: ClassArmCreateManyInput | ClassArmCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * ClassArm createManyAndReturn
   */
  export type ClassArmCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * The data used to create many ClassArms.
     */
    data: ClassArmCreateManyInput | ClassArmCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * ClassArm update
   */
  export type ClassArmUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * The data needed to update a ClassArm.
     */
    data: XOR<ClassArmUpdateInput, ClassArmUncheckedUpdateInput>
    /**
     * Choose, which ClassArm to update.
     */
    where: ClassArmWhereUniqueInput
  }

  /**
   * ClassArm updateMany
   */
  export type ClassArmUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update ClassArms.
     */
    data: XOR<ClassArmUpdateManyMutationInput, ClassArmUncheckedUpdateManyInput>
    /**
     * Filter which ClassArms to update
     */
    where?: ClassArmWhereInput
    /**
     * Limit how many ClassArms to update.
     */
    limit?: number
  }

  /**
   * ClassArm updateManyAndReturn
   */
  export type ClassArmUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * The data used to update ClassArms.
     */
    data: XOR<ClassArmUpdateManyMutationInput, ClassArmUncheckedUpdateManyInput>
    /**
     * Filter which ClassArms to update
     */
    where?: ClassArmWhereInput
    /**
     * Limit how many ClassArms to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * ClassArm upsert
   */
  export type ClassArmUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * The filter to search for the ClassArm to update in case it exists.
     */
    where: ClassArmWhereUniqueInput
    /**
     * In case the ClassArm found by the `where` argument doesn't exist, create a new ClassArm with this data.
     */
    create: XOR<ClassArmCreateInput, ClassArmUncheckedCreateInput>
    /**
     * In case the ClassArm was found with the provided `where` argument, update it with this data.
     */
    update: XOR<ClassArmUpdateInput, ClassArmUncheckedUpdateInput>
  }

  /**
   * ClassArm delete
   */
  export type ClassArmDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    /**
     * Filter which ClassArm to delete.
     */
    where: ClassArmWhereUniqueInput
  }

  /**
   * ClassArm deleteMany
   */
  export type ClassArmDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ClassArms to delete
     */
    where?: ClassArmWhereInput
    /**
     * Limit how many ClassArms to delete.
     */
    limit?: number
  }

  /**
   * ClassArm.students
   */
  export type ClassArm$studentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the StudentProfile
     */
    select?: StudentProfileSelect<ExtArgs> | null
    /**
     * Omit specific fields from the StudentProfile
     */
    omit?: StudentProfileOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: StudentProfileInclude<ExtArgs> | null
    where?: StudentProfileWhereInput
    orderBy?: StudentProfileOrderByWithRelationInput | StudentProfileOrderByWithRelationInput[]
    cursor?: StudentProfileWhereUniqueInput
    take?: number
    skip?: number
    distinct?: StudentProfileScalarFieldEnum | StudentProfileScalarFieldEnum[]
  }

  /**
   * ClassArm.subjects
   */
  export type ClassArm$subjectsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    where?: SubjectWhereInput
    orderBy?: SubjectOrderByWithRelationInput | SubjectOrderByWithRelationInput[]
    cursor?: SubjectWhereUniqueInput
    take?: number
    skip?: number
    distinct?: SubjectScalarFieldEnum | SubjectScalarFieldEnum[]
  }

  /**
   * ClassArm.subjectAssignments
   */
  export type ClassArm$subjectAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    where?: TeacherSubjectWhereInput
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    cursor?: TeacherSubjectWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TeacherSubjectScalarFieldEnum | TeacherSubjectScalarFieldEnum[]
  }

  /**
   * ClassArm.classTeachers
   */
  export type ClassArm$classTeachersArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassTeacher
     */
    select?: ClassTeacherSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassTeacher
     */
    omit?: ClassTeacherOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassTeacherInclude<ExtArgs> | null
    where?: ClassTeacherWhereInput
    orderBy?: ClassTeacherOrderByWithRelationInput | ClassTeacherOrderByWithRelationInput[]
    cursor?: ClassTeacherWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ClassTeacherScalarFieldEnum | ClassTeacherScalarFieldEnum[]
  }

  /**
   * ClassArm without action
   */
  export type ClassArmDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
  }


  /**
   * Model Subject
   */

  export type AggregateSubject = {
    _count: SubjectCountAggregateOutputType | null
    _min: SubjectMinAggregateOutputType | null
    _max: SubjectMaxAggregateOutputType | null
  }

  export type SubjectMinAggregateOutputType = {
    id: string | null
    name: string | null
    classId: string | null
    classArmId: string | null
    status: string | null
  }

  export type SubjectMaxAggregateOutputType = {
    id: string | null
    name: string | null
    classId: string | null
    classArmId: string | null
    status: string | null
  }

  export type SubjectCountAggregateOutputType = {
    id: number
    name: number
    classId: number
    classArmId: number
    status: number
    _all: number
  }


  export type SubjectMinAggregateInputType = {
    id?: true
    name?: true
    classId?: true
    classArmId?: true
    status?: true
  }

  export type SubjectMaxAggregateInputType = {
    id?: true
    name?: true
    classId?: true
    classArmId?: true
    status?: true
  }

  export type SubjectCountAggregateInputType = {
    id?: true
    name?: true
    classId?: true
    classArmId?: true
    status?: true
    _all?: true
  }

  export type SubjectAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Subject to aggregate.
     */
    where?: SubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Subjects to fetch.
     */
    orderBy?: SubjectOrderByWithRelationInput | SubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: SubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Subjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Subjects.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Subjects
    **/
    _count?: true | SubjectCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: SubjectMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: SubjectMaxAggregateInputType
  }

  export type GetSubjectAggregateType<T extends SubjectAggregateArgs> = {
        [P in keyof T & keyof AggregateSubject]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateSubject[P]>
      : GetScalarType<T[P], AggregateSubject[P]>
  }




  export type SubjectGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: SubjectWhereInput
    orderBy?: SubjectOrderByWithAggregationInput | SubjectOrderByWithAggregationInput[]
    by: SubjectScalarFieldEnum[] | SubjectScalarFieldEnum
    having?: SubjectScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: SubjectCountAggregateInputType | true
    _min?: SubjectMinAggregateInputType
    _max?: SubjectMaxAggregateInputType
  }

  export type SubjectGroupByOutputType = {
    id: string
    name: string
    classId: string
    classArmId: string | null
    status: string
    _count: SubjectCountAggregateOutputType | null
    _min: SubjectMinAggregateOutputType | null
    _max: SubjectMaxAggregateOutputType | null
  }

  type GetSubjectGroupByPayload<T extends SubjectGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<SubjectGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof SubjectGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], SubjectGroupByOutputType[P]>
            : GetScalarType<T[P], SubjectGroupByOutputType[P]>
        }
      >
    >


  export type SubjectSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    classId?: boolean
    classArmId?: boolean
    status?: boolean
    scores?: boolean | Subject$scoresArgs<ExtArgs>
    teacherAssignments?: boolean | Subject$teacherAssignmentsArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | Subject$classArmArgs<ExtArgs>
    _count?: boolean | SubjectCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["subject"]>

  export type SubjectSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    classId?: boolean
    classArmId?: boolean
    status?: boolean
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | Subject$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["subject"]>

  export type SubjectSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    name?: boolean
    classId?: boolean
    classArmId?: boolean
    status?: boolean
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | Subject$classArmArgs<ExtArgs>
  }, ExtArgs["result"]["subject"]>

  export type SubjectSelectScalar = {
    id?: boolean
    name?: boolean
    classId?: boolean
    classArmId?: boolean
    status?: boolean
  }

  export type SubjectOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "name" | "classId" | "classArmId" | "status", ExtArgs["result"]["subject"]>
  export type SubjectInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    scores?: boolean | Subject$scoresArgs<ExtArgs>
    teacherAssignments?: boolean | Subject$teacherAssignmentsArgs<ExtArgs>
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | Subject$classArmArgs<ExtArgs>
    _count?: boolean | SubjectCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type SubjectIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | Subject$classArmArgs<ExtArgs>
  }
  export type SubjectIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    class?: boolean | ClassDefaultArgs<ExtArgs>
    classArm?: boolean | Subject$classArmArgs<ExtArgs>
  }

  export type $SubjectPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Subject"
    objects: {
      scores: Prisma.$ScorePayload<ExtArgs>[]
      teacherAssignments: Prisma.$TeacherSubjectPayload<ExtArgs>[]
      class: Prisma.$ClassPayload<ExtArgs>
      classArm: Prisma.$ClassArmPayload<ExtArgs> | null
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      name: string
      classId: string
      classArmId: string | null
      status: string
    }, ExtArgs["result"]["subject"]>
    composites: {}
  }

  type SubjectGetPayload<S extends boolean | null | undefined | SubjectDefaultArgs> = $Result.GetResult<Prisma.$SubjectPayload, S>

  type SubjectCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<SubjectFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: SubjectCountAggregateInputType | true
    }

  export interface SubjectDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Subject'], meta: { name: 'Subject' } }
    /**
     * Find zero or one Subject that matches the filter.
     * @param {SubjectFindUniqueArgs} args - Arguments to find a Subject
     * @example
     * // Get one Subject
     * const subject = await prisma.subject.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends SubjectFindUniqueArgs>(args: SelectSubset<T, SubjectFindUniqueArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one Subject that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {SubjectFindUniqueOrThrowArgs} args - Arguments to find a Subject
     * @example
     * // Get one Subject
     * const subject = await prisma.subject.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends SubjectFindUniqueOrThrowArgs>(args: SelectSubset<T, SubjectFindUniqueOrThrowArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Subject that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SubjectFindFirstArgs} args - Arguments to find a Subject
     * @example
     * // Get one Subject
     * const subject = await prisma.subject.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends SubjectFindFirstArgs>(args?: SelectSubset<T, SubjectFindFirstArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Subject that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SubjectFindFirstOrThrowArgs} args - Arguments to find a Subject
     * @example
     * // Get one Subject
     * const subject = await prisma.subject.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends SubjectFindFirstOrThrowArgs>(args?: SelectSubset<T, SubjectFindFirstOrThrowArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Subjects that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SubjectFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Subjects
     * const subjects = await prisma.subject.findMany()
     * 
     * // Get first 10 Subjects
     * const subjects = await prisma.subject.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const subjectWithIdOnly = await prisma.subject.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends SubjectFindManyArgs>(args?: SelectSubset<T, SubjectFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a Subject.
     * @param {SubjectCreateArgs} args - Arguments to create a Subject.
     * @example
     * // Create one Subject
     * const Subject = await prisma.subject.create({
     *   data: {
     *     // ... data to create a Subject
     *   }
     * })
     * 
     */
    create<T extends SubjectCreateArgs>(args: SelectSubset<T, SubjectCreateArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Subjects.
     * @param {SubjectCreateManyArgs} args - Arguments to create many Subjects.
     * @example
     * // Create many Subjects
     * const subject = await prisma.subject.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends SubjectCreateManyArgs>(args?: SelectSubset<T, SubjectCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Subjects and returns the data saved in the database.
     * @param {SubjectCreateManyAndReturnArgs} args - Arguments to create many Subjects.
     * @example
     * // Create many Subjects
     * const subject = await prisma.subject.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Subjects and only return the `id`
     * const subjectWithIdOnly = await prisma.subject.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends SubjectCreateManyAndReturnArgs>(args?: SelectSubset<T, SubjectCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a Subject.
     * @param {SubjectDeleteArgs} args - Arguments to delete one Subject.
     * @example
     * // Delete one Subject
     * const Subject = await prisma.subject.delete({
     *   where: {
     *     // ... filter to delete one Subject
     *   }
     * })
     * 
     */
    delete<T extends SubjectDeleteArgs>(args: SelectSubset<T, SubjectDeleteArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one Subject.
     * @param {SubjectUpdateArgs} args - Arguments to update one Subject.
     * @example
     * // Update one Subject
     * const subject = await prisma.subject.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends SubjectUpdateArgs>(args: SelectSubset<T, SubjectUpdateArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Subjects.
     * @param {SubjectDeleteManyArgs} args - Arguments to filter Subjects to delete.
     * @example
     * // Delete a few Subjects
     * const { count } = await prisma.subject.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends SubjectDeleteManyArgs>(args?: SelectSubset<T, SubjectDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Subjects.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SubjectUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Subjects
     * const subject = await prisma.subject.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends SubjectUpdateManyArgs>(args: SelectSubset<T, SubjectUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Subjects and returns the data updated in the database.
     * @param {SubjectUpdateManyAndReturnArgs} args - Arguments to update many Subjects.
     * @example
     * // Update many Subjects
     * const subject = await prisma.subject.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Subjects and only return the `id`
     * const subjectWithIdOnly = await prisma.subject.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends SubjectUpdateManyAndReturnArgs>(args: SelectSubset<T, SubjectUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one Subject.
     * @param {SubjectUpsertArgs} args - Arguments to update or create a Subject.
     * @example
     * // Update or create a Subject
     * const subject = await prisma.subject.upsert({
     *   create: {
     *     // ... data to create a Subject
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Subject we want to update
     *   }
     * })
     */
    upsert<T extends SubjectUpsertArgs>(args: SelectSubset<T, SubjectUpsertArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Subjects.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SubjectCountArgs} args - Arguments to filter Subjects to count.
     * @example
     * // Count the number of Subjects
     * const count = await prisma.subject.count({
     *   where: {
     *     // ... the filter for the Subjects we want to count
     *   }
     * })
    **/
    count<T extends SubjectCountArgs>(
      args?: Subset<T, SubjectCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], SubjectCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Subject.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SubjectAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends SubjectAggregateArgs>(args: Subset<T, SubjectAggregateArgs>): Prisma.PrismaPromise<GetSubjectAggregateType<T>>

    /**
     * Group by Subject.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {SubjectGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends SubjectGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: SubjectGroupByArgs['orderBy'] }
        : { orderBy?: SubjectGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, SubjectGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetSubjectGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Subject model
   */
  readonly fields: SubjectFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Subject.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__SubjectClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    scores<T extends Subject$scoresArgs<ExtArgs> = {}>(args?: Subset<T, Subject$scoresArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    teacherAssignments<T extends Subject$teacherAssignmentsArgs<ExtArgs> = {}>(args?: Subset<T, Subject$teacherAssignmentsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TeacherSubjectPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    class<T extends ClassDefaultArgs<ExtArgs> = {}>(args?: Subset<T, ClassDefaultArgs<ExtArgs>>): Prisma__ClassClient<$Result.GetResult<Prisma.$ClassPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    classArm<T extends Subject$classArmArgs<ExtArgs> = {}>(args?: Subset<T, Subject$classArmArgs<ExtArgs>>): Prisma__ClassArmClient<$Result.GetResult<Prisma.$ClassArmPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Subject model
   */
  interface SubjectFieldRefs {
    readonly id: FieldRef<"Subject", 'String'>
    readonly name: FieldRef<"Subject", 'String'>
    readonly classId: FieldRef<"Subject", 'String'>
    readonly classArmId: FieldRef<"Subject", 'String'>
    readonly status: FieldRef<"Subject", 'String'>
  }
    

  // Custom InputTypes
  /**
   * Subject findUnique
   */
  export type SubjectFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * Filter, which Subject to fetch.
     */
    where: SubjectWhereUniqueInput
  }

  /**
   * Subject findUniqueOrThrow
   */
  export type SubjectFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * Filter, which Subject to fetch.
     */
    where: SubjectWhereUniqueInput
  }

  /**
   * Subject findFirst
   */
  export type SubjectFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * Filter, which Subject to fetch.
     */
    where?: SubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Subjects to fetch.
     */
    orderBy?: SubjectOrderByWithRelationInput | SubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Subjects.
     */
    cursor?: SubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Subjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Subjects.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Subjects.
     */
    distinct?: SubjectScalarFieldEnum | SubjectScalarFieldEnum[]
  }

  /**
   * Subject findFirstOrThrow
   */
  export type SubjectFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * Filter, which Subject to fetch.
     */
    where?: SubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Subjects to fetch.
     */
    orderBy?: SubjectOrderByWithRelationInput | SubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Subjects.
     */
    cursor?: SubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Subjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Subjects.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Subjects.
     */
    distinct?: SubjectScalarFieldEnum | SubjectScalarFieldEnum[]
  }

  /**
   * Subject findMany
   */
  export type SubjectFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * Filter, which Subjects to fetch.
     */
    where?: SubjectWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Subjects to fetch.
     */
    orderBy?: SubjectOrderByWithRelationInput | SubjectOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Subjects.
     */
    cursor?: SubjectWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Subjects from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Subjects.
     */
    skip?: number
    distinct?: SubjectScalarFieldEnum | SubjectScalarFieldEnum[]
  }

  /**
   * Subject create
   */
  export type SubjectCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * The data needed to create a Subject.
     */
    data: XOR<SubjectCreateInput, SubjectUncheckedCreateInput>
  }

  /**
   * Subject createMany
   */
  export type SubjectCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Subjects.
     */
    data: SubjectCreateManyInput | SubjectCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Subject createManyAndReturn
   */
  export type SubjectCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * The data used to create many Subjects.
     */
    data: SubjectCreateManyInput | SubjectCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * Subject update
   */
  export type SubjectUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * The data needed to update a Subject.
     */
    data: XOR<SubjectUpdateInput, SubjectUncheckedUpdateInput>
    /**
     * Choose, which Subject to update.
     */
    where: SubjectWhereUniqueInput
  }

  /**
   * Subject updateMany
   */
  export type SubjectUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Subjects.
     */
    data: XOR<SubjectUpdateManyMutationInput, SubjectUncheckedUpdateManyInput>
    /**
     * Filter which Subjects to update
     */
    where?: SubjectWhereInput
    /**
     * Limit how many Subjects to update.
     */
    limit?: number
  }

  /**
   * Subject updateManyAndReturn
   */
  export type SubjectUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * The data used to update Subjects.
     */
    data: XOR<SubjectUpdateManyMutationInput, SubjectUncheckedUpdateManyInput>
    /**
     * Filter which Subjects to update
     */
    where?: SubjectWhereInput
    /**
     * Limit how many Subjects to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * Subject upsert
   */
  export type SubjectUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * The filter to search for the Subject to update in case it exists.
     */
    where: SubjectWhereUniqueInput
    /**
     * In case the Subject found by the `where` argument doesn't exist, create a new Subject with this data.
     */
    create: XOR<SubjectCreateInput, SubjectUncheckedCreateInput>
    /**
     * In case the Subject was found with the provided `where` argument, update it with this data.
     */
    update: XOR<SubjectUpdateInput, SubjectUncheckedUpdateInput>
  }

  /**
   * Subject delete
   */
  export type SubjectDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
    /**
     * Filter which Subject to delete.
     */
    where: SubjectWhereUniqueInput
  }

  /**
   * Subject deleteMany
   */
  export type SubjectDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Subjects to delete
     */
    where?: SubjectWhereInput
    /**
     * Limit how many Subjects to delete.
     */
    limit?: number
  }

  /**
   * Subject.scores
   */
  export type Subject$scoresArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    where?: ScoreWhereInput
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    cursor?: ScoreWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ScoreScalarFieldEnum | ScoreScalarFieldEnum[]
  }

  /**
   * Subject.teacherAssignments
   */
  export type Subject$teacherAssignmentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TeacherSubject
     */
    select?: TeacherSubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TeacherSubject
     */
    omit?: TeacherSubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TeacherSubjectInclude<ExtArgs> | null
    where?: TeacherSubjectWhereInput
    orderBy?: TeacherSubjectOrderByWithRelationInput | TeacherSubjectOrderByWithRelationInput[]
    cursor?: TeacherSubjectWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TeacherSubjectScalarFieldEnum | TeacherSubjectScalarFieldEnum[]
  }

  /**
   * Subject.classArm
   */
  export type Subject$classArmArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ClassArm
     */
    select?: ClassArmSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ClassArm
     */
    omit?: ClassArmOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ClassArmInclude<ExtArgs> | null
    where?: ClassArmWhereInput
  }

  /**
   * Subject without action
   */
  export type SubjectDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Subject
     */
    select?: SubjectSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Subject
     */
    omit?: SubjectOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: SubjectInclude<ExtArgs> | null
  }


  /**
   * Model Score
   */

  export type AggregateScore = {
    _count: ScoreCountAggregateOutputType | null
    _avg: ScoreAvgAggregateOutputType | null
    _sum: ScoreSumAggregateOutputType | null
    _min: ScoreMinAggregateOutputType | null
    _max: ScoreMaxAggregateOutputType | null
  }

  export type ScoreAvgAggregateOutputType = {
    caScore: number | null
    examScore: number | null
    totalScore: number | null
  }

  export type ScoreSumAggregateOutputType = {
    caScore: number | null
    examScore: number | null
    totalScore: number | null
  }

  export type ScoreMinAggregateOutputType = {
    id: string | null
    studentId: string | null
    subjectId: string | null
    caScore: number | null
    examScore: number | null
    totalScore: number | null
    createdAt: Date | null
    updatedAt: Date | null
    sessionId: string | null
    termId: string | null
  }

  export type ScoreMaxAggregateOutputType = {
    id: string | null
    studentId: string | null
    subjectId: string | null
    caScore: number | null
    examScore: number | null
    totalScore: number | null
    createdAt: Date | null
    updatedAt: Date | null
    sessionId: string | null
    termId: string | null
  }

  export type ScoreCountAggregateOutputType = {
    id: number
    studentId: number
    subjectId: number
    caScore: number
    examScore: number
    totalScore: number
    createdAt: number
    updatedAt: number
    sessionId: number
    termId: number
    _all: number
  }


  export type ScoreAvgAggregateInputType = {
    caScore?: true
    examScore?: true
    totalScore?: true
  }

  export type ScoreSumAggregateInputType = {
    caScore?: true
    examScore?: true
    totalScore?: true
  }

  export type ScoreMinAggregateInputType = {
    id?: true
    studentId?: true
    subjectId?: true
    caScore?: true
    examScore?: true
    totalScore?: true
    createdAt?: true
    updatedAt?: true
    sessionId?: true
    termId?: true
  }

  export type ScoreMaxAggregateInputType = {
    id?: true
    studentId?: true
    subjectId?: true
    caScore?: true
    examScore?: true
    totalScore?: true
    createdAt?: true
    updatedAt?: true
    sessionId?: true
    termId?: true
  }

  export type ScoreCountAggregateInputType = {
    id?: true
    studentId?: true
    subjectId?: true
    caScore?: true
    examScore?: true
    totalScore?: true
    createdAt?: true
    updatedAt?: true
    sessionId?: true
    termId?: true
    _all?: true
  }

  export type ScoreAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Score to aggregate.
     */
    where?: ScoreWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Scores to fetch.
     */
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: ScoreWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Scores from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Scores.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Scores
    **/
    _count?: true | ScoreCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: ScoreAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: ScoreSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: ScoreMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: ScoreMaxAggregateInputType
  }

  export type GetScoreAggregateType<T extends ScoreAggregateArgs> = {
        [P in keyof T & keyof AggregateScore]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateScore[P]>
      : GetScalarType<T[P], AggregateScore[P]>
  }




  export type ScoreGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ScoreWhereInput
    orderBy?: ScoreOrderByWithAggregationInput | ScoreOrderByWithAggregationInput[]
    by: ScoreScalarFieldEnum[] | ScoreScalarFieldEnum
    having?: ScoreScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: ScoreCountAggregateInputType | true
    _avg?: ScoreAvgAggregateInputType
    _sum?: ScoreSumAggregateInputType
    _min?: ScoreMinAggregateInputType
    _max?: ScoreMaxAggregateInputType
  }

  export type ScoreGroupByOutputType = {
    id: string
    studentId: string
    subjectId: string
    caScore: number | null
    examScore: number | null
    totalScore: number | null
    createdAt: Date
    updatedAt: Date
    sessionId: string
    termId: string
    _count: ScoreCountAggregateOutputType | null
    _avg: ScoreAvgAggregateOutputType | null
    _sum: ScoreSumAggregateOutputType | null
    _min: ScoreMinAggregateOutputType | null
    _max: ScoreMaxAggregateOutputType | null
  }

  type GetScoreGroupByPayload<T extends ScoreGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<ScoreGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof ScoreGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], ScoreGroupByOutputType[P]>
            : GetScalarType<T[P], ScoreGroupByOutputType[P]>
        }
      >
    >


  export type ScoreSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    studentId?: boolean
    subjectId?: boolean
    caScore?: boolean
    examScore?: boolean
    totalScore?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    sessionId?: boolean
    termId?: boolean
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    student?: boolean | StudentProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    term?: boolean | AcademicTermDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["score"]>

  export type ScoreSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    studentId?: boolean
    subjectId?: boolean
    caScore?: boolean
    examScore?: boolean
    totalScore?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    sessionId?: boolean
    termId?: boolean
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    student?: boolean | StudentProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    term?: boolean | AcademicTermDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["score"]>

  export type ScoreSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    studentId?: boolean
    subjectId?: boolean
    caScore?: boolean
    examScore?: boolean
    totalScore?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    sessionId?: boolean
    termId?: boolean
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    student?: boolean | StudentProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    term?: boolean | AcademicTermDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["score"]>

  export type ScoreSelectScalar = {
    id?: boolean
    studentId?: boolean
    subjectId?: boolean
    caScore?: boolean
    examScore?: boolean
    totalScore?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    sessionId?: boolean
    termId?: boolean
  }

  export type ScoreOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "studentId" | "subjectId" | "caScore" | "examScore" | "totalScore" | "createdAt" | "updatedAt" | "sessionId" | "termId", ExtArgs["result"]["score"]>
  export type ScoreInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    student?: boolean | StudentProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    term?: boolean | AcademicTermDefaultArgs<ExtArgs>
  }
  export type ScoreIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    student?: boolean | StudentProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    term?: boolean | AcademicTermDefaultArgs<ExtArgs>
  }
  export type ScoreIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    session?: boolean | AcademicSessionDefaultArgs<ExtArgs>
    student?: boolean | StudentProfileDefaultArgs<ExtArgs>
    subject?: boolean | SubjectDefaultArgs<ExtArgs>
    term?: boolean | AcademicTermDefaultArgs<ExtArgs>
  }

  export type $ScorePayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Score"
    objects: {
      session: Prisma.$AcademicSessionPayload<ExtArgs>
      student: Prisma.$StudentProfilePayload<ExtArgs>
      subject: Prisma.$SubjectPayload<ExtArgs>
      term: Prisma.$AcademicTermPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      studentId: string
      subjectId: string
      caScore: number | null
      examScore: number | null
      totalScore: number | null
      createdAt: Date
      updatedAt: Date
      sessionId: string
      termId: string
    }, ExtArgs["result"]["score"]>
    composites: {}
  }

  type ScoreGetPayload<S extends boolean | null | undefined | ScoreDefaultArgs> = $Result.GetResult<Prisma.$ScorePayload, S>

  type ScoreCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<ScoreFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: ScoreCountAggregateInputType | true
    }

  export interface ScoreDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Score'], meta: { name: 'Score' } }
    /**
     * Find zero or one Score that matches the filter.
     * @param {ScoreFindUniqueArgs} args - Arguments to find a Score
     * @example
     * // Get one Score
     * const score = await prisma.score.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends ScoreFindUniqueArgs>(args: SelectSubset<T, ScoreFindUniqueArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one Score that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {ScoreFindUniqueOrThrowArgs} args - Arguments to find a Score
     * @example
     * // Get one Score
     * const score = await prisma.score.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends ScoreFindUniqueOrThrowArgs>(args: SelectSubset<T, ScoreFindUniqueOrThrowArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Score that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScoreFindFirstArgs} args - Arguments to find a Score
     * @example
     * // Get one Score
     * const score = await prisma.score.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends ScoreFindFirstArgs>(args?: SelectSubset<T, ScoreFindFirstArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Score that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScoreFindFirstOrThrowArgs} args - Arguments to find a Score
     * @example
     * // Get one Score
     * const score = await prisma.score.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends ScoreFindFirstOrThrowArgs>(args?: SelectSubset<T, ScoreFindFirstOrThrowArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Scores that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScoreFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Scores
     * const scores = await prisma.score.findMany()
     * 
     * // Get first 10 Scores
     * const scores = await prisma.score.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const scoreWithIdOnly = await prisma.score.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends ScoreFindManyArgs>(args?: SelectSubset<T, ScoreFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a Score.
     * @param {ScoreCreateArgs} args - Arguments to create a Score.
     * @example
     * // Create one Score
     * const Score = await prisma.score.create({
     *   data: {
     *     // ... data to create a Score
     *   }
     * })
     * 
     */
    create<T extends ScoreCreateArgs>(args: SelectSubset<T, ScoreCreateArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Scores.
     * @param {ScoreCreateManyArgs} args - Arguments to create many Scores.
     * @example
     * // Create many Scores
     * const score = await prisma.score.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends ScoreCreateManyArgs>(args?: SelectSubset<T, ScoreCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Scores and returns the data saved in the database.
     * @param {ScoreCreateManyAndReturnArgs} args - Arguments to create many Scores.
     * @example
     * // Create many Scores
     * const score = await prisma.score.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Scores and only return the `id`
     * const scoreWithIdOnly = await prisma.score.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends ScoreCreateManyAndReturnArgs>(args?: SelectSubset<T, ScoreCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a Score.
     * @param {ScoreDeleteArgs} args - Arguments to delete one Score.
     * @example
     * // Delete one Score
     * const Score = await prisma.score.delete({
     *   where: {
     *     // ... filter to delete one Score
     *   }
     * })
     * 
     */
    delete<T extends ScoreDeleteArgs>(args: SelectSubset<T, ScoreDeleteArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one Score.
     * @param {ScoreUpdateArgs} args - Arguments to update one Score.
     * @example
     * // Update one Score
     * const score = await prisma.score.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends ScoreUpdateArgs>(args: SelectSubset<T, ScoreUpdateArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Scores.
     * @param {ScoreDeleteManyArgs} args - Arguments to filter Scores to delete.
     * @example
     * // Delete a few Scores
     * const { count } = await prisma.score.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends ScoreDeleteManyArgs>(args?: SelectSubset<T, ScoreDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Scores.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScoreUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Scores
     * const score = await prisma.score.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends ScoreUpdateManyArgs>(args: SelectSubset<T, ScoreUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Scores and returns the data updated in the database.
     * @param {ScoreUpdateManyAndReturnArgs} args - Arguments to update many Scores.
     * @example
     * // Update many Scores
     * const score = await prisma.score.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Scores and only return the `id`
     * const scoreWithIdOnly = await prisma.score.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends ScoreUpdateManyAndReturnArgs>(args: SelectSubset<T, ScoreUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one Score.
     * @param {ScoreUpsertArgs} args - Arguments to update or create a Score.
     * @example
     * // Update or create a Score
     * const score = await prisma.score.upsert({
     *   create: {
     *     // ... data to create a Score
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Score we want to update
     *   }
     * })
     */
    upsert<T extends ScoreUpsertArgs>(args: SelectSubset<T, ScoreUpsertArgs<ExtArgs>>): Prisma__ScoreClient<$Result.GetResult<Prisma.$ScorePayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Scores.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScoreCountArgs} args - Arguments to filter Scores to count.
     * @example
     * // Count the number of Scores
     * const count = await prisma.score.count({
     *   where: {
     *     // ... the filter for the Scores we want to count
     *   }
     * })
    **/
    count<T extends ScoreCountArgs>(
      args?: Subset<T, ScoreCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], ScoreCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Score.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScoreAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends ScoreAggregateArgs>(args: Subset<T, ScoreAggregateArgs>): Prisma.PrismaPromise<GetScoreAggregateType<T>>

    /**
     * Group by Score.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScoreGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends ScoreGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: ScoreGroupByArgs['orderBy'] }
        : { orderBy?: ScoreGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, ScoreGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetScoreGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Score model
   */
  readonly fields: ScoreFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Score.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__ScoreClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    session<T extends AcademicSessionDefaultArgs<ExtArgs> = {}>(args?: Subset<T, AcademicSessionDefaultArgs<ExtArgs>>): Prisma__AcademicSessionClient<$Result.GetResult<Prisma.$AcademicSessionPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    student<T extends StudentProfileDefaultArgs<ExtArgs> = {}>(args?: Subset<T, StudentProfileDefaultArgs<ExtArgs>>): Prisma__StudentProfileClient<$Result.GetResult<Prisma.$StudentProfilePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    subject<T extends SubjectDefaultArgs<ExtArgs> = {}>(args?: Subset<T, SubjectDefaultArgs<ExtArgs>>): Prisma__SubjectClient<$Result.GetResult<Prisma.$SubjectPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    term<T extends AcademicTermDefaultArgs<ExtArgs> = {}>(args?: Subset<T, AcademicTermDefaultArgs<ExtArgs>>): Prisma__AcademicTermClient<$Result.GetResult<Prisma.$AcademicTermPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Score model
   */
  interface ScoreFieldRefs {
    readonly id: FieldRef<"Score", 'String'>
    readonly studentId: FieldRef<"Score", 'String'>
    readonly subjectId: FieldRef<"Score", 'String'>
    readonly caScore: FieldRef<"Score", 'Float'>
    readonly examScore: FieldRef<"Score", 'Float'>
    readonly totalScore: FieldRef<"Score", 'Float'>
    readonly createdAt: FieldRef<"Score", 'DateTime'>
    readonly updatedAt: FieldRef<"Score", 'DateTime'>
    readonly sessionId: FieldRef<"Score", 'String'>
    readonly termId: FieldRef<"Score", 'String'>
  }
    

  // Custom InputTypes
  /**
   * Score findUnique
   */
  export type ScoreFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * Filter, which Score to fetch.
     */
    where: ScoreWhereUniqueInput
  }

  /**
   * Score findUniqueOrThrow
   */
  export type ScoreFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * Filter, which Score to fetch.
     */
    where: ScoreWhereUniqueInput
  }

  /**
   * Score findFirst
   */
  export type ScoreFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * Filter, which Score to fetch.
     */
    where?: ScoreWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Scores to fetch.
     */
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Scores.
     */
    cursor?: ScoreWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Scores from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Scores.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Scores.
     */
    distinct?: ScoreScalarFieldEnum | ScoreScalarFieldEnum[]
  }

  /**
   * Score findFirstOrThrow
   */
  export type ScoreFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * Filter, which Score to fetch.
     */
    where?: ScoreWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Scores to fetch.
     */
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Scores.
     */
    cursor?: ScoreWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Scores from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Scores.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Scores.
     */
    distinct?: ScoreScalarFieldEnum | ScoreScalarFieldEnum[]
  }

  /**
   * Score findMany
   */
  export type ScoreFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * Filter, which Scores to fetch.
     */
    where?: ScoreWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Scores to fetch.
     */
    orderBy?: ScoreOrderByWithRelationInput | ScoreOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Scores.
     */
    cursor?: ScoreWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Scores from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Scores.
     */
    skip?: number
    distinct?: ScoreScalarFieldEnum | ScoreScalarFieldEnum[]
  }

  /**
   * Score create
   */
  export type ScoreCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * The data needed to create a Score.
     */
    data: XOR<ScoreCreateInput, ScoreUncheckedCreateInput>
  }

  /**
   * Score createMany
   */
  export type ScoreCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Scores.
     */
    data: ScoreCreateManyInput | ScoreCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Score createManyAndReturn
   */
  export type ScoreCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * The data used to create many Scores.
     */
    data: ScoreCreateManyInput | ScoreCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * Score update
   */
  export type ScoreUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * The data needed to update a Score.
     */
    data: XOR<ScoreUpdateInput, ScoreUncheckedUpdateInput>
    /**
     * Choose, which Score to update.
     */
    where: ScoreWhereUniqueInput
  }

  /**
   * Score updateMany
   */
  export type ScoreUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Scores.
     */
    data: XOR<ScoreUpdateManyMutationInput, ScoreUncheckedUpdateManyInput>
    /**
     * Filter which Scores to update
     */
    where?: ScoreWhereInput
    /**
     * Limit how many Scores to update.
     */
    limit?: number
  }

  /**
   * Score updateManyAndReturn
   */
  export type ScoreUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * The data used to update Scores.
     */
    data: XOR<ScoreUpdateManyMutationInput, ScoreUncheckedUpdateManyInput>
    /**
     * Filter which Scores to update
     */
    where?: ScoreWhereInput
    /**
     * Limit how many Scores to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * Score upsert
   */
  export type ScoreUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * The filter to search for the Score to update in case it exists.
     */
    where: ScoreWhereUniqueInput
    /**
     * In case the Score found by the `where` argument doesn't exist, create a new Score with this data.
     */
    create: XOR<ScoreCreateInput, ScoreUncheckedCreateInput>
    /**
     * In case the Score was found with the provided `where` argument, update it with this data.
     */
    update: XOR<ScoreUpdateInput, ScoreUncheckedUpdateInput>
  }

  /**
   * Score delete
   */
  export type ScoreDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
    /**
     * Filter which Score to delete.
     */
    where: ScoreWhereUniqueInput
  }

  /**
   * Score deleteMany
   */
  export type ScoreDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Scores to delete
     */
    where?: ScoreWhereInput
    /**
     * Limit how many Scores to delete.
     */
    limit?: number
  }

  /**
   * Score without action
   */
  export type ScoreDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Score
     */
    select?: ScoreSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Score
     */
    omit?: ScoreOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScoreInclude<ExtArgs> | null
  }


  /**
   * Enums
   */

  export const TransactionIsolationLevel: {
    ReadUncommitted: 'ReadUncommitted',
    ReadCommitted: 'ReadCommitted',
    RepeatableRead: 'RepeatableRead',
    Serializable: 'Serializable'
  };

  export type TransactionIsolationLevel = (typeof TransactionIsolationLevel)[keyof typeof TransactionIsolationLevel]


  export const SchoolScalarFieldEnum: {
    id: 'id',
    name: 'name',
    subdomain: 'subdomain',
    logoUrl: 'logoUrl',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type SchoolScalarFieldEnum = (typeof SchoolScalarFieldEnum)[keyof typeof SchoolScalarFieldEnum]


  export const UserScalarFieldEnum: {
    id: 'id',
    name: 'name',
    email: 'email',
    hashedPassword: 'hashedPassword',
    role: 'role',
    schoolId: 'schoolId',
    mustChangePassword: 'mustChangePassword',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type UserScalarFieldEnum = (typeof UserScalarFieldEnum)[keyof typeof UserScalarFieldEnum]


  export const TeacherProfileScalarFieldEnum: {
    id: 'id',
    userId: 'userId',
    firstName: 'firstName',
    lastName: 'lastName',
    phone: 'phone',
    gender: 'gender',
    address: 'address'
  };

  export type TeacherProfileScalarFieldEnum = (typeof TeacherProfileScalarFieldEnum)[keyof typeof TeacherProfileScalarFieldEnum]


  export const TeacherSubjectScalarFieldEnum: {
    id: 'id',
    teacherId: 'teacherId',
    subjectId: 'subjectId',
    classId: 'classId',
    classArmId: 'classArmId',
    createdAt: 'createdAt'
  };

  export type TeacherSubjectScalarFieldEnum = (typeof TeacherSubjectScalarFieldEnum)[keyof typeof TeacherSubjectScalarFieldEnum]


  export const ClassTeacherScalarFieldEnum: {
    id: 'id',
    teacherId: 'teacherId',
    classId: 'classId',
    classArmId: 'classArmId',
    createdAt: 'createdAt'
  };

  export type ClassTeacherScalarFieldEnum = (typeof ClassTeacherScalarFieldEnum)[keyof typeof ClassTeacherScalarFieldEnum]


  export const StudentProfileScalarFieldEnum: {
    id: 'id',
    userId: 'userId',
    admissionNumber: 'admissionNumber',
    status: 'status',
    classId: 'classId',
    firstName: 'firstName',
    lastName: 'lastName',
    middleName: 'middleName',
    gender: 'gender',
    dateOfBirth: 'dateOfBirth',
    classArmId: 'classArmId',
    enrollmentDate: 'enrollmentDate',
    parentName: 'parentName',
    parentPhone: 'parentPhone',
    parentEmail: 'parentEmail',
    parentAddress: 'parentAddress',
    passportPhoto: 'passportPhoto'
  };

  export type StudentProfileScalarFieldEnum = (typeof StudentProfileScalarFieldEnum)[keyof typeof StudentProfileScalarFieldEnum]


  export const AcademicSessionScalarFieldEnum: {
    id: 'id',
    name: 'name',
    startDate: 'startDate',
    endDate: 'endDate',
    isActive: 'isActive',
    schoolId: 'schoolId',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type AcademicSessionScalarFieldEnum = (typeof AcademicSessionScalarFieldEnum)[keyof typeof AcademicSessionScalarFieldEnum]


  export const AcademicTermScalarFieldEnum: {
    id: 'id',
    name: 'name',
    startDate: 'startDate',
    endDate: 'endDate',
    isActive: 'isActive',
    schoolId: 'schoolId',
    sessionId: 'sessionId',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type AcademicTermScalarFieldEnum = (typeof AcademicTermScalarFieldEnum)[keyof typeof AcademicTermScalarFieldEnum]


  export const ClassScalarFieldEnum: {
    id: 'id',
    name: 'name',
    schoolId: 'schoolId',
    status: 'status'
  };

  export type ClassScalarFieldEnum = (typeof ClassScalarFieldEnum)[keyof typeof ClassScalarFieldEnum]


  export const ClassArmScalarFieldEnum: {
    id: 'id',
    name: 'name',
    classId: 'classId'
  };

  export type ClassArmScalarFieldEnum = (typeof ClassArmScalarFieldEnum)[keyof typeof ClassArmScalarFieldEnum]


  export const SubjectScalarFieldEnum: {
    id: 'id',
    name: 'name',
    classId: 'classId',
    classArmId: 'classArmId',
    status: 'status'
  };

  export type SubjectScalarFieldEnum = (typeof SubjectScalarFieldEnum)[keyof typeof SubjectScalarFieldEnum]


  export const ScoreScalarFieldEnum: {
    id: 'id',
    studentId: 'studentId',
    subjectId: 'subjectId',
    caScore: 'caScore',
    examScore: 'examScore',
    totalScore: 'totalScore',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    sessionId: 'sessionId',
    termId: 'termId'
  };

  export type ScoreScalarFieldEnum = (typeof ScoreScalarFieldEnum)[keyof typeof ScoreScalarFieldEnum]


  export const SortOrder: {
    asc: 'asc',
    desc: 'desc'
  };

  export type SortOrder = (typeof SortOrder)[keyof typeof SortOrder]


  export const QueryMode: {
    default: 'default',
    insensitive: 'insensitive'
  };

  export type QueryMode = (typeof QueryMode)[keyof typeof QueryMode]


  export const NullsOrder: {
    first: 'first',
    last: 'last'
  };

  export type NullsOrder = (typeof NullsOrder)[keyof typeof NullsOrder]


  /**
   * Field references
   */


  /**
   * Reference to a field of type 'String'
   */
  export type StringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String'>
    


  /**
   * Reference to a field of type 'String[]'
   */
  export type ListStringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String[]'>
    


  /**
   * Reference to a field of type 'DateTime'
   */
  export type DateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime'>
    


  /**
   * Reference to a field of type 'DateTime[]'
   */
  export type ListDateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime[]'>
    


  /**
   * Reference to a field of type 'Role'
   */
  export type EnumRoleFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Role'>
    


  /**
   * Reference to a field of type 'Role[]'
   */
  export type ListEnumRoleFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Role[]'>
    


  /**
   * Reference to a field of type 'Boolean'
   */
  export type BooleanFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Boolean'>
    


  /**
   * Reference to a field of type 'Float'
   */
  export type FloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float'>
    


  /**
   * Reference to a field of type 'Float[]'
   */
  export type ListFloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float[]'>
    


  /**
   * Reference to a field of type 'Int'
   */
  export type IntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int'>
    


  /**
   * Reference to a field of type 'Int[]'
   */
  export type ListIntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int[]'>
    
  /**
   * Deep Input Types
   */


  export type SchoolWhereInput = {
    AND?: SchoolWhereInput | SchoolWhereInput[]
    OR?: SchoolWhereInput[]
    NOT?: SchoolWhereInput | SchoolWhereInput[]
    id?: StringFilter<"School"> | string
    name?: StringFilter<"School"> | string
    subdomain?: StringFilter<"School"> | string
    logoUrl?: StringNullableFilter<"School"> | string | null
    createdAt?: DateTimeFilter<"School"> | Date | string
    updatedAt?: DateTimeFilter<"School"> | Date | string
    sessions?: AcademicSessionListRelationFilter
    terms?: AcademicTermListRelationFilter
    classes?: ClassListRelationFilter
    users?: UserListRelationFilter
  }

  export type SchoolOrderByWithRelationInput = {
    id?: SortOrder
    name?: SortOrder
    subdomain?: SortOrder
    logoUrl?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    sessions?: AcademicSessionOrderByRelationAggregateInput
    terms?: AcademicTermOrderByRelationAggregateInput
    classes?: ClassOrderByRelationAggregateInput
    users?: UserOrderByRelationAggregateInput
  }

  export type SchoolWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    subdomain?: string
    AND?: SchoolWhereInput | SchoolWhereInput[]
    OR?: SchoolWhereInput[]
    NOT?: SchoolWhereInput | SchoolWhereInput[]
    name?: StringFilter<"School"> | string
    logoUrl?: StringNullableFilter<"School"> | string | null
    createdAt?: DateTimeFilter<"School"> | Date | string
    updatedAt?: DateTimeFilter<"School"> | Date | string
    sessions?: AcademicSessionListRelationFilter
    terms?: AcademicTermListRelationFilter
    classes?: ClassListRelationFilter
    users?: UserListRelationFilter
  }, "id" | "subdomain">

  export type SchoolOrderByWithAggregationInput = {
    id?: SortOrder
    name?: SortOrder
    subdomain?: SortOrder
    logoUrl?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: SchoolCountOrderByAggregateInput
    _max?: SchoolMaxOrderByAggregateInput
    _min?: SchoolMinOrderByAggregateInput
  }

  export type SchoolScalarWhereWithAggregatesInput = {
    AND?: SchoolScalarWhereWithAggregatesInput | SchoolScalarWhereWithAggregatesInput[]
    OR?: SchoolScalarWhereWithAggregatesInput[]
    NOT?: SchoolScalarWhereWithAggregatesInput | SchoolScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"School"> | string
    name?: StringWithAggregatesFilter<"School"> | string
    subdomain?: StringWithAggregatesFilter<"School"> | string
    logoUrl?: StringNullableWithAggregatesFilter<"School"> | string | null
    createdAt?: DateTimeWithAggregatesFilter<"School"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"School"> | Date | string
  }

  export type UserWhereInput = {
    AND?: UserWhereInput | UserWhereInput[]
    OR?: UserWhereInput[]
    NOT?: UserWhereInput | UserWhereInput[]
    id?: StringFilter<"User"> | string
    name?: StringFilter<"User"> | string
    email?: StringFilter<"User"> | string
    hashedPassword?: StringFilter<"User"> | string
    role?: EnumRoleFilter<"User"> | $Enums.Role
    schoolId?: StringNullableFilter<"User"> | string | null
    mustChangePassword?: BoolFilter<"User"> | boolean
    createdAt?: DateTimeFilter<"User"> | Date | string
    updatedAt?: DateTimeFilter<"User"> | Date | string
    studentProfile?: XOR<StudentProfileNullableScalarRelationFilter, StudentProfileWhereInput> | null
    teacherProfile?: XOR<TeacherProfileNullableScalarRelationFilter, TeacherProfileWhereInput> | null
    school?: XOR<SchoolNullableScalarRelationFilter, SchoolWhereInput> | null
  }

  export type UserOrderByWithRelationInput = {
    id?: SortOrder
    name?: SortOrder
    email?: SortOrder
    hashedPassword?: SortOrder
    role?: SortOrder
    schoolId?: SortOrderInput | SortOrder
    mustChangePassword?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    studentProfile?: StudentProfileOrderByWithRelationInput
    teacherProfile?: TeacherProfileOrderByWithRelationInput
    school?: SchoolOrderByWithRelationInput
  }

  export type UserWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    email?: string
    AND?: UserWhereInput | UserWhereInput[]
    OR?: UserWhereInput[]
    NOT?: UserWhereInput | UserWhereInput[]
    name?: StringFilter<"User"> | string
    hashedPassword?: StringFilter<"User"> | string
    role?: EnumRoleFilter<"User"> | $Enums.Role
    schoolId?: StringNullableFilter<"User"> | string | null
    mustChangePassword?: BoolFilter<"User"> | boolean
    createdAt?: DateTimeFilter<"User"> | Date | string
    updatedAt?: DateTimeFilter<"User"> | Date | string
    studentProfile?: XOR<StudentProfileNullableScalarRelationFilter, StudentProfileWhereInput> | null
    teacherProfile?: XOR<TeacherProfileNullableScalarRelationFilter, TeacherProfileWhereInput> | null
    school?: XOR<SchoolNullableScalarRelationFilter, SchoolWhereInput> | null
  }, "id" | "email">

  export type UserOrderByWithAggregationInput = {
    id?: SortOrder
    name?: SortOrder
    email?: SortOrder
    hashedPassword?: SortOrder
    role?: SortOrder
    schoolId?: SortOrderInput | SortOrder
    mustChangePassword?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: UserCountOrderByAggregateInput
    _max?: UserMaxOrderByAggregateInput
    _min?: UserMinOrderByAggregateInput
  }

  export type UserScalarWhereWithAggregatesInput = {
    AND?: UserScalarWhereWithAggregatesInput | UserScalarWhereWithAggregatesInput[]
    OR?: UserScalarWhereWithAggregatesInput[]
    NOT?: UserScalarWhereWithAggregatesInput | UserScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"User"> | string
    name?: StringWithAggregatesFilter<"User"> | string
    email?: StringWithAggregatesFilter<"User"> | string
    hashedPassword?: StringWithAggregatesFilter<"User"> | string
    role?: EnumRoleWithAggregatesFilter<"User"> | $Enums.Role
    schoolId?: StringNullableWithAggregatesFilter<"User"> | string | null
    mustChangePassword?: BoolWithAggregatesFilter<"User"> | boolean
    createdAt?: DateTimeWithAggregatesFilter<"User"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"User"> | Date | string
  }

  export type TeacherProfileWhereInput = {
    AND?: TeacherProfileWhereInput | TeacherProfileWhereInput[]
    OR?: TeacherProfileWhereInput[]
    NOT?: TeacherProfileWhereInput | TeacherProfileWhereInput[]
    id?: StringFilter<"TeacherProfile"> | string
    userId?: StringFilter<"TeacherProfile"> | string
    firstName?: StringFilter<"TeacherProfile"> | string
    lastName?: StringFilter<"TeacherProfile"> | string
    phone?: StringFilter<"TeacherProfile"> | string
    gender?: StringNullableFilter<"TeacherProfile"> | string | null
    address?: StringNullableFilter<"TeacherProfile"> | string | null
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
    subjectAssignments?: TeacherSubjectListRelationFilter
    classTeacherRoles?: ClassTeacherListRelationFilter
  }

  export type TeacherProfileOrderByWithRelationInput = {
    id?: SortOrder
    userId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    phone?: SortOrder
    gender?: SortOrderInput | SortOrder
    address?: SortOrderInput | SortOrder
    user?: UserOrderByWithRelationInput
    subjectAssignments?: TeacherSubjectOrderByRelationAggregateInput
    classTeacherRoles?: ClassTeacherOrderByRelationAggregateInput
  }

  export type TeacherProfileWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    userId?: string
    AND?: TeacherProfileWhereInput | TeacherProfileWhereInput[]
    OR?: TeacherProfileWhereInput[]
    NOT?: TeacherProfileWhereInput | TeacherProfileWhereInput[]
    firstName?: StringFilter<"TeacherProfile"> | string
    lastName?: StringFilter<"TeacherProfile"> | string
    phone?: StringFilter<"TeacherProfile"> | string
    gender?: StringNullableFilter<"TeacherProfile"> | string | null
    address?: StringNullableFilter<"TeacherProfile"> | string | null
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
    subjectAssignments?: TeacherSubjectListRelationFilter
    classTeacherRoles?: ClassTeacherListRelationFilter
  }, "id" | "userId">

  export type TeacherProfileOrderByWithAggregationInput = {
    id?: SortOrder
    userId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    phone?: SortOrder
    gender?: SortOrderInput | SortOrder
    address?: SortOrderInput | SortOrder
    _count?: TeacherProfileCountOrderByAggregateInput
    _max?: TeacherProfileMaxOrderByAggregateInput
    _min?: TeacherProfileMinOrderByAggregateInput
  }

  export type TeacherProfileScalarWhereWithAggregatesInput = {
    AND?: TeacherProfileScalarWhereWithAggregatesInput | TeacherProfileScalarWhereWithAggregatesInput[]
    OR?: TeacherProfileScalarWhereWithAggregatesInput[]
    NOT?: TeacherProfileScalarWhereWithAggregatesInput | TeacherProfileScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"TeacherProfile"> | string
    userId?: StringWithAggregatesFilter<"TeacherProfile"> | string
    firstName?: StringWithAggregatesFilter<"TeacherProfile"> | string
    lastName?: StringWithAggregatesFilter<"TeacherProfile"> | string
    phone?: StringWithAggregatesFilter<"TeacherProfile"> | string
    gender?: StringNullableWithAggregatesFilter<"TeacherProfile"> | string | null
    address?: StringNullableWithAggregatesFilter<"TeacherProfile"> | string | null
  }

  export type TeacherSubjectWhereInput = {
    AND?: TeacherSubjectWhereInput | TeacherSubjectWhereInput[]
    OR?: TeacherSubjectWhereInput[]
    NOT?: TeacherSubjectWhereInput | TeacherSubjectWhereInput[]
    id?: StringFilter<"TeacherSubject"> | string
    teacherId?: StringFilter<"TeacherSubject"> | string
    subjectId?: StringFilter<"TeacherSubject"> | string
    classId?: StringFilter<"TeacherSubject"> | string
    classArmId?: StringNullableFilter<"TeacherSubject"> | string | null
    createdAt?: DateTimeFilter<"TeacherSubject"> | Date | string
    teacher?: XOR<TeacherProfileScalarRelationFilter, TeacherProfileWhereInput>
    subject?: XOR<SubjectScalarRelationFilter, SubjectWhereInput>
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
  }

  export type TeacherSubjectOrderByWithRelationInput = {
    id?: SortOrder
    teacherId?: SortOrder
    subjectId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    teacher?: TeacherProfileOrderByWithRelationInput
    subject?: SubjectOrderByWithRelationInput
    class?: ClassOrderByWithRelationInput
    classArm?: ClassArmOrderByWithRelationInput
  }

  export type TeacherSubjectWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    teacherId_subjectId_classId_classArmId?: TeacherSubjectTeacherIdSubjectIdClassIdClassArmIdCompoundUniqueInput
    AND?: TeacherSubjectWhereInput | TeacherSubjectWhereInput[]
    OR?: TeacherSubjectWhereInput[]
    NOT?: TeacherSubjectWhereInput | TeacherSubjectWhereInput[]
    teacherId?: StringFilter<"TeacherSubject"> | string
    subjectId?: StringFilter<"TeacherSubject"> | string
    classId?: StringFilter<"TeacherSubject"> | string
    classArmId?: StringNullableFilter<"TeacherSubject"> | string | null
    createdAt?: DateTimeFilter<"TeacherSubject"> | Date | string
    teacher?: XOR<TeacherProfileScalarRelationFilter, TeacherProfileWhereInput>
    subject?: XOR<SubjectScalarRelationFilter, SubjectWhereInput>
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
  }, "id" | "teacherId_subjectId_classId_classArmId">

  export type TeacherSubjectOrderByWithAggregationInput = {
    id?: SortOrder
    teacherId?: SortOrder
    subjectId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    _count?: TeacherSubjectCountOrderByAggregateInput
    _max?: TeacherSubjectMaxOrderByAggregateInput
    _min?: TeacherSubjectMinOrderByAggregateInput
  }

  export type TeacherSubjectScalarWhereWithAggregatesInput = {
    AND?: TeacherSubjectScalarWhereWithAggregatesInput | TeacherSubjectScalarWhereWithAggregatesInput[]
    OR?: TeacherSubjectScalarWhereWithAggregatesInput[]
    NOT?: TeacherSubjectScalarWhereWithAggregatesInput | TeacherSubjectScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"TeacherSubject"> | string
    teacherId?: StringWithAggregatesFilter<"TeacherSubject"> | string
    subjectId?: StringWithAggregatesFilter<"TeacherSubject"> | string
    classId?: StringWithAggregatesFilter<"TeacherSubject"> | string
    classArmId?: StringNullableWithAggregatesFilter<"TeacherSubject"> | string | null
    createdAt?: DateTimeWithAggregatesFilter<"TeacherSubject"> | Date | string
  }

  export type ClassTeacherWhereInput = {
    AND?: ClassTeacherWhereInput | ClassTeacherWhereInput[]
    OR?: ClassTeacherWhereInput[]
    NOT?: ClassTeacherWhereInput | ClassTeacherWhereInput[]
    id?: StringFilter<"ClassTeacher"> | string
    teacherId?: StringFilter<"ClassTeacher"> | string
    classId?: StringFilter<"ClassTeacher"> | string
    classArmId?: StringNullableFilter<"ClassTeacher"> | string | null
    createdAt?: DateTimeFilter<"ClassTeacher"> | Date | string
    teacher?: XOR<TeacherProfileScalarRelationFilter, TeacherProfileWhereInput>
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
  }

  export type ClassTeacherOrderByWithRelationInput = {
    id?: SortOrder
    teacherId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    teacher?: TeacherProfileOrderByWithRelationInput
    class?: ClassOrderByWithRelationInput
    classArm?: ClassArmOrderByWithRelationInput
  }

  export type ClassTeacherWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: ClassTeacherWhereInput | ClassTeacherWhereInput[]
    OR?: ClassTeacherWhereInput[]
    NOT?: ClassTeacherWhereInput | ClassTeacherWhereInput[]
    teacherId?: StringFilter<"ClassTeacher"> | string
    classId?: StringFilter<"ClassTeacher"> | string
    classArmId?: StringNullableFilter<"ClassTeacher"> | string | null
    createdAt?: DateTimeFilter<"ClassTeacher"> | Date | string
    teacher?: XOR<TeacherProfileScalarRelationFilter, TeacherProfileWhereInput>
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
  }, "id">

  export type ClassTeacherOrderByWithAggregationInput = {
    id?: SortOrder
    teacherId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    _count?: ClassTeacherCountOrderByAggregateInput
    _max?: ClassTeacherMaxOrderByAggregateInput
    _min?: ClassTeacherMinOrderByAggregateInput
  }

  export type ClassTeacherScalarWhereWithAggregatesInput = {
    AND?: ClassTeacherScalarWhereWithAggregatesInput | ClassTeacherScalarWhereWithAggregatesInput[]
    OR?: ClassTeacherScalarWhereWithAggregatesInput[]
    NOT?: ClassTeacherScalarWhereWithAggregatesInput | ClassTeacherScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"ClassTeacher"> | string
    teacherId?: StringWithAggregatesFilter<"ClassTeacher"> | string
    classId?: StringWithAggregatesFilter<"ClassTeacher"> | string
    classArmId?: StringNullableWithAggregatesFilter<"ClassTeacher"> | string | null
    createdAt?: DateTimeWithAggregatesFilter<"ClassTeacher"> | Date | string
  }

  export type StudentProfileWhereInput = {
    AND?: StudentProfileWhereInput | StudentProfileWhereInput[]
    OR?: StudentProfileWhereInput[]
    NOT?: StudentProfileWhereInput | StudentProfileWhereInput[]
    id?: StringFilter<"StudentProfile"> | string
    userId?: StringFilter<"StudentProfile"> | string
    admissionNumber?: StringFilter<"StudentProfile"> | string
    status?: StringFilter<"StudentProfile"> | string
    classId?: StringFilter<"StudentProfile"> | string
    firstName?: StringFilter<"StudentProfile"> | string
    lastName?: StringFilter<"StudentProfile"> | string
    middleName?: StringNullableFilter<"StudentProfile"> | string | null
    gender?: StringFilter<"StudentProfile"> | string
    dateOfBirth?: DateTimeFilter<"StudentProfile"> | Date | string
    classArmId?: StringNullableFilter<"StudentProfile"> | string | null
    enrollmentDate?: DateTimeFilter<"StudentProfile"> | Date | string
    parentName?: StringFilter<"StudentProfile"> | string
    parentPhone?: StringFilter<"StudentProfile"> | string
    parentEmail?: StringNullableFilter<"StudentProfile"> | string | null
    parentAddress?: StringNullableFilter<"StudentProfile"> | string | null
    passportPhoto?: StringNullableFilter<"StudentProfile"> | string | null
    scores?: ScoreListRelationFilter
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }

  export type StudentProfileOrderByWithRelationInput = {
    id?: SortOrder
    userId?: SortOrder
    admissionNumber?: SortOrder
    status?: SortOrder
    classId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    middleName?: SortOrderInput | SortOrder
    gender?: SortOrder
    dateOfBirth?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    enrollmentDate?: SortOrder
    parentName?: SortOrder
    parentPhone?: SortOrder
    parentEmail?: SortOrderInput | SortOrder
    parentAddress?: SortOrderInput | SortOrder
    passportPhoto?: SortOrderInput | SortOrder
    scores?: ScoreOrderByRelationAggregateInput
    class?: ClassOrderByWithRelationInput
    classArm?: ClassArmOrderByWithRelationInput
    user?: UserOrderByWithRelationInput
  }

  export type StudentProfileWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    userId?: string
    admissionNumber_classId?: StudentProfileAdmissionNumberClassIdCompoundUniqueInput
    AND?: StudentProfileWhereInput | StudentProfileWhereInput[]
    OR?: StudentProfileWhereInput[]
    NOT?: StudentProfileWhereInput | StudentProfileWhereInput[]
    admissionNumber?: StringFilter<"StudentProfile"> | string
    status?: StringFilter<"StudentProfile"> | string
    classId?: StringFilter<"StudentProfile"> | string
    firstName?: StringFilter<"StudentProfile"> | string
    lastName?: StringFilter<"StudentProfile"> | string
    middleName?: StringNullableFilter<"StudentProfile"> | string | null
    gender?: StringFilter<"StudentProfile"> | string
    dateOfBirth?: DateTimeFilter<"StudentProfile"> | Date | string
    classArmId?: StringNullableFilter<"StudentProfile"> | string | null
    enrollmentDate?: DateTimeFilter<"StudentProfile"> | Date | string
    parentName?: StringFilter<"StudentProfile"> | string
    parentPhone?: StringFilter<"StudentProfile"> | string
    parentEmail?: StringNullableFilter<"StudentProfile"> | string | null
    parentAddress?: StringNullableFilter<"StudentProfile"> | string | null
    passportPhoto?: StringNullableFilter<"StudentProfile"> | string | null
    scores?: ScoreListRelationFilter
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }, "id" | "userId" | "admissionNumber_classId">

  export type StudentProfileOrderByWithAggregationInput = {
    id?: SortOrder
    userId?: SortOrder
    admissionNumber?: SortOrder
    status?: SortOrder
    classId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    middleName?: SortOrderInput | SortOrder
    gender?: SortOrder
    dateOfBirth?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    enrollmentDate?: SortOrder
    parentName?: SortOrder
    parentPhone?: SortOrder
    parentEmail?: SortOrderInput | SortOrder
    parentAddress?: SortOrderInput | SortOrder
    passportPhoto?: SortOrderInput | SortOrder
    _count?: StudentProfileCountOrderByAggregateInput
    _max?: StudentProfileMaxOrderByAggregateInput
    _min?: StudentProfileMinOrderByAggregateInput
  }

  export type StudentProfileScalarWhereWithAggregatesInput = {
    AND?: StudentProfileScalarWhereWithAggregatesInput | StudentProfileScalarWhereWithAggregatesInput[]
    OR?: StudentProfileScalarWhereWithAggregatesInput[]
    NOT?: StudentProfileScalarWhereWithAggregatesInput | StudentProfileScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"StudentProfile"> | string
    userId?: StringWithAggregatesFilter<"StudentProfile"> | string
    admissionNumber?: StringWithAggregatesFilter<"StudentProfile"> | string
    status?: StringWithAggregatesFilter<"StudentProfile"> | string
    classId?: StringWithAggregatesFilter<"StudentProfile"> | string
    firstName?: StringWithAggregatesFilter<"StudentProfile"> | string
    lastName?: StringWithAggregatesFilter<"StudentProfile"> | string
    middleName?: StringNullableWithAggregatesFilter<"StudentProfile"> | string | null
    gender?: StringWithAggregatesFilter<"StudentProfile"> | string
    dateOfBirth?: DateTimeWithAggregatesFilter<"StudentProfile"> | Date | string
    classArmId?: StringNullableWithAggregatesFilter<"StudentProfile"> | string | null
    enrollmentDate?: DateTimeWithAggregatesFilter<"StudentProfile"> | Date | string
    parentName?: StringWithAggregatesFilter<"StudentProfile"> | string
    parentPhone?: StringWithAggregatesFilter<"StudentProfile"> | string
    parentEmail?: StringNullableWithAggregatesFilter<"StudentProfile"> | string | null
    parentAddress?: StringNullableWithAggregatesFilter<"StudentProfile"> | string | null
    passportPhoto?: StringNullableWithAggregatesFilter<"StudentProfile"> | string | null
  }

  export type AcademicSessionWhereInput = {
    AND?: AcademicSessionWhereInput | AcademicSessionWhereInput[]
    OR?: AcademicSessionWhereInput[]
    NOT?: AcademicSessionWhereInput | AcademicSessionWhereInput[]
    id?: StringFilter<"AcademicSession"> | string
    name?: StringFilter<"AcademicSession"> | string
    startDate?: DateTimeFilter<"AcademicSession"> | Date | string
    endDate?: DateTimeFilter<"AcademicSession"> | Date | string
    isActive?: BoolFilter<"AcademicSession"> | boolean
    schoolId?: StringFilter<"AcademicSession"> | string
    createdAt?: DateTimeFilter<"AcademicSession"> | Date | string
    updatedAt?: DateTimeFilter<"AcademicSession"> | Date | string
    school?: XOR<SchoolScalarRelationFilter, SchoolWhereInput>
    terms?: AcademicTermListRelationFilter
    scores?: ScoreListRelationFilter
  }

  export type AcademicSessionOrderByWithRelationInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    school?: SchoolOrderByWithRelationInput
    terms?: AcademicTermOrderByRelationAggregateInput
    scores?: ScoreOrderByRelationAggregateInput
  }

  export type AcademicSessionWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    name_schoolId?: AcademicSessionNameSchoolIdCompoundUniqueInput
    AND?: AcademicSessionWhereInput | AcademicSessionWhereInput[]
    OR?: AcademicSessionWhereInput[]
    NOT?: AcademicSessionWhereInput | AcademicSessionWhereInput[]
    name?: StringFilter<"AcademicSession"> | string
    startDate?: DateTimeFilter<"AcademicSession"> | Date | string
    endDate?: DateTimeFilter<"AcademicSession"> | Date | string
    isActive?: BoolFilter<"AcademicSession"> | boolean
    schoolId?: StringFilter<"AcademicSession"> | string
    createdAt?: DateTimeFilter<"AcademicSession"> | Date | string
    updatedAt?: DateTimeFilter<"AcademicSession"> | Date | string
    school?: XOR<SchoolScalarRelationFilter, SchoolWhereInput>
    terms?: AcademicTermListRelationFilter
    scores?: ScoreListRelationFilter
  }, "id" | "name_schoolId">

  export type AcademicSessionOrderByWithAggregationInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: AcademicSessionCountOrderByAggregateInput
    _max?: AcademicSessionMaxOrderByAggregateInput
    _min?: AcademicSessionMinOrderByAggregateInput
  }

  export type AcademicSessionScalarWhereWithAggregatesInput = {
    AND?: AcademicSessionScalarWhereWithAggregatesInput | AcademicSessionScalarWhereWithAggregatesInput[]
    OR?: AcademicSessionScalarWhereWithAggregatesInput[]
    NOT?: AcademicSessionScalarWhereWithAggregatesInput | AcademicSessionScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"AcademicSession"> | string
    name?: StringWithAggregatesFilter<"AcademicSession"> | string
    startDate?: DateTimeWithAggregatesFilter<"AcademicSession"> | Date | string
    endDate?: DateTimeWithAggregatesFilter<"AcademicSession"> | Date | string
    isActive?: BoolWithAggregatesFilter<"AcademicSession"> | boolean
    schoolId?: StringWithAggregatesFilter<"AcademicSession"> | string
    createdAt?: DateTimeWithAggregatesFilter<"AcademicSession"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"AcademicSession"> | Date | string
  }

  export type AcademicTermWhereInput = {
    AND?: AcademicTermWhereInput | AcademicTermWhereInput[]
    OR?: AcademicTermWhereInput[]
    NOT?: AcademicTermWhereInput | AcademicTermWhereInput[]
    id?: StringFilter<"AcademicTerm"> | string
    name?: StringFilter<"AcademicTerm"> | string
    startDate?: DateTimeFilter<"AcademicTerm"> | Date | string
    endDate?: DateTimeFilter<"AcademicTerm"> | Date | string
    isActive?: BoolFilter<"AcademicTerm"> | boolean
    schoolId?: StringFilter<"AcademicTerm"> | string
    sessionId?: StringFilter<"AcademicTerm"> | string
    createdAt?: DateTimeFilter<"AcademicTerm"> | Date | string
    updatedAt?: DateTimeFilter<"AcademicTerm"> | Date | string
    school?: XOR<SchoolScalarRelationFilter, SchoolWhereInput>
    session?: XOR<AcademicSessionScalarRelationFilter, AcademicSessionWhereInput>
    scores?: ScoreListRelationFilter
  }

  export type AcademicTermOrderByWithRelationInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    sessionId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    school?: SchoolOrderByWithRelationInput
    session?: AcademicSessionOrderByWithRelationInput
    scores?: ScoreOrderByRelationAggregateInput
  }

  export type AcademicTermWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    name_sessionId?: AcademicTermNameSessionIdCompoundUniqueInput
    AND?: AcademicTermWhereInput | AcademicTermWhereInput[]
    OR?: AcademicTermWhereInput[]
    NOT?: AcademicTermWhereInput | AcademicTermWhereInput[]
    name?: StringFilter<"AcademicTerm"> | string
    startDate?: DateTimeFilter<"AcademicTerm"> | Date | string
    endDate?: DateTimeFilter<"AcademicTerm"> | Date | string
    isActive?: BoolFilter<"AcademicTerm"> | boolean
    schoolId?: StringFilter<"AcademicTerm"> | string
    sessionId?: StringFilter<"AcademicTerm"> | string
    createdAt?: DateTimeFilter<"AcademicTerm"> | Date | string
    updatedAt?: DateTimeFilter<"AcademicTerm"> | Date | string
    school?: XOR<SchoolScalarRelationFilter, SchoolWhereInput>
    session?: XOR<AcademicSessionScalarRelationFilter, AcademicSessionWhereInput>
    scores?: ScoreListRelationFilter
  }, "id" | "name_sessionId">

  export type AcademicTermOrderByWithAggregationInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    sessionId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: AcademicTermCountOrderByAggregateInput
    _max?: AcademicTermMaxOrderByAggregateInput
    _min?: AcademicTermMinOrderByAggregateInput
  }

  export type AcademicTermScalarWhereWithAggregatesInput = {
    AND?: AcademicTermScalarWhereWithAggregatesInput | AcademicTermScalarWhereWithAggregatesInput[]
    OR?: AcademicTermScalarWhereWithAggregatesInput[]
    NOT?: AcademicTermScalarWhereWithAggregatesInput | AcademicTermScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"AcademicTerm"> | string
    name?: StringWithAggregatesFilter<"AcademicTerm"> | string
    startDate?: DateTimeWithAggregatesFilter<"AcademicTerm"> | Date | string
    endDate?: DateTimeWithAggregatesFilter<"AcademicTerm"> | Date | string
    isActive?: BoolWithAggregatesFilter<"AcademicTerm"> | boolean
    schoolId?: StringWithAggregatesFilter<"AcademicTerm"> | string
    sessionId?: StringWithAggregatesFilter<"AcademicTerm"> | string
    createdAt?: DateTimeWithAggregatesFilter<"AcademicTerm"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"AcademicTerm"> | Date | string
  }

  export type ClassWhereInput = {
    AND?: ClassWhereInput | ClassWhereInput[]
    OR?: ClassWhereInput[]
    NOT?: ClassWhereInput | ClassWhereInput[]
    id?: StringFilter<"Class"> | string
    name?: StringFilter<"Class"> | string
    schoolId?: StringFilter<"Class"> | string
    status?: StringFilter<"Class"> | string
    school?: XOR<SchoolScalarRelationFilter, SchoolWhereInput>
    students?: StudentProfileListRelationFilter
    arms?: ClassArmListRelationFilter
    subjects?: SubjectListRelationFilter
    subjectAssignments?: TeacherSubjectListRelationFilter
    classTeachers?: ClassTeacherListRelationFilter
  }

  export type ClassOrderByWithRelationInput = {
    id?: SortOrder
    name?: SortOrder
    schoolId?: SortOrder
    status?: SortOrder
    school?: SchoolOrderByWithRelationInput
    students?: StudentProfileOrderByRelationAggregateInput
    arms?: ClassArmOrderByRelationAggregateInput
    subjects?: SubjectOrderByRelationAggregateInput
    subjectAssignments?: TeacherSubjectOrderByRelationAggregateInput
    classTeachers?: ClassTeacherOrderByRelationAggregateInput
  }

  export type ClassWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    name_schoolId?: ClassNameSchoolIdCompoundUniqueInput
    AND?: ClassWhereInput | ClassWhereInput[]
    OR?: ClassWhereInput[]
    NOT?: ClassWhereInput | ClassWhereInput[]
    name?: StringFilter<"Class"> | string
    schoolId?: StringFilter<"Class"> | string
    status?: StringFilter<"Class"> | string
    school?: XOR<SchoolScalarRelationFilter, SchoolWhereInput>
    students?: StudentProfileListRelationFilter
    arms?: ClassArmListRelationFilter
    subjects?: SubjectListRelationFilter
    subjectAssignments?: TeacherSubjectListRelationFilter
    classTeachers?: ClassTeacherListRelationFilter
  }, "id" | "name_schoolId">

  export type ClassOrderByWithAggregationInput = {
    id?: SortOrder
    name?: SortOrder
    schoolId?: SortOrder
    status?: SortOrder
    _count?: ClassCountOrderByAggregateInput
    _max?: ClassMaxOrderByAggregateInput
    _min?: ClassMinOrderByAggregateInput
  }

  export type ClassScalarWhereWithAggregatesInput = {
    AND?: ClassScalarWhereWithAggregatesInput | ClassScalarWhereWithAggregatesInput[]
    OR?: ClassScalarWhereWithAggregatesInput[]
    NOT?: ClassScalarWhereWithAggregatesInput | ClassScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"Class"> | string
    name?: StringWithAggregatesFilter<"Class"> | string
    schoolId?: StringWithAggregatesFilter<"Class"> | string
    status?: StringWithAggregatesFilter<"Class"> | string
  }

  export type ClassArmWhereInput = {
    AND?: ClassArmWhereInput | ClassArmWhereInput[]
    OR?: ClassArmWhereInput[]
    NOT?: ClassArmWhereInput | ClassArmWhereInput[]
    id?: StringFilter<"ClassArm"> | string
    name?: StringFilter<"ClassArm"> | string
    classId?: StringFilter<"ClassArm"> | string
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    students?: StudentProfileListRelationFilter
    subjects?: SubjectListRelationFilter
    subjectAssignments?: TeacherSubjectListRelationFilter
    classTeachers?: ClassTeacherListRelationFilter
  }

  export type ClassArmOrderByWithRelationInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
    class?: ClassOrderByWithRelationInput
    students?: StudentProfileOrderByRelationAggregateInput
    subjects?: SubjectOrderByRelationAggregateInput
    subjectAssignments?: TeacherSubjectOrderByRelationAggregateInput
    classTeachers?: ClassTeacherOrderByRelationAggregateInput
  }

  export type ClassArmWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    name_classId?: ClassArmNameClassIdCompoundUniqueInput
    AND?: ClassArmWhereInput | ClassArmWhereInput[]
    OR?: ClassArmWhereInput[]
    NOT?: ClassArmWhereInput | ClassArmWhereInput[]
    name?: StringFilter<"ClassArm"> | string
    classId?: StringFilter<"ClassArm"> | string
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    students?: StudentProfileListRelationFilter
    subjects?: SubjectListRelationFilter
    subjectAssignments?: TeacherSubjectListRelationFilter
    classTeachers?: ClassTeacherListRelationFilter
  }, "id" | "name_classId">

  export type ClassArmOrderByWithAggregationInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
    _count?: ClassArmCountOrderByAggregateInput
    _max?: ClassArmMaxOrderByAggregateInput
    _min?: ClassArmMinOrderByAggregateInput
  }

  export type ClassArmScalarWhereWithAggregatesInput = {
    AND?: ClassArmScalarWhereWithAggregatesInput | ClassArmScalarWhereWithAggregatesInput[]
    OR?: ClassArmScalarWhereWithAggregatesInput[]
    NOT?: ClassArmScalarWhereWithAggregatesInput | ClassArmScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"ClassArm"> | string
    name?: StringWithAggregatesFilter<"ClassArm"> | string
    classId?: StringWithAggregatesFilter<"ClassArm"> | string
  }

  export type SubjectWhereInput = {
    AND?: SubjectWhereInput | SubjectWhereInput[]
    OR?: SubjectWhereInput[]
    NOT?: SubjectWhereInput | SubjectWhereInput[]
    id?: StringFilter<"Subject"> | string
    name?: StringFilter<"Subject"> | string
    classId?: StringFilter<"Subject"> | string
    classArmId?: StringNullableFilter<"Subject"> | string | null
    status?: StringFilter<"Subject"> | string
    scores?: ScoreListRelationFilter
    teacherAssignments?: TeacherSubjectListRelationFilter
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
  }

  export type SubjectOrderByWithRelationInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    status?: SortOrder
    scores?: ScoreOrderByRelationAggregateInput
    teacherAssignments?: TeacherSubjectOrderByRelationAggregateInput
    class?: ClassOrderByWithRelationInput
    classArm?: ClassArmOrderByWithRelationInput
  }

  export type SubjectWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: SubjectWhereInput | SubjectWhereInput[]
    OR?: SubjectWhereInput[]
    NOT?: SubjectWhereInput | SubjectWhereInput[]
    name?: StringFilter<"Subject"> | string
    classId?: StringFilter<"Subject"> | string
    classArmId?: StringNullableFilter<"Subject"> | string | null
    status?: StringFilter<"Subject"> | string
    scores?: ScoreListRelationFilter
    teacherAssignments?: TeacherSubjectListRelationFilter
    class?: XOR<ClassScalarRelationFilter, ClassWhereInput>
    classArm?: XOR<ClassArmNullableScalarRelationFilter, ClassArmWhereInput> | null
  }, "id">

  export type SubjectOrderByWithAggregationInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrderInput | SortOrder
    status?: SortOrder
    _count?: SubjectCountOrderByAggregateInput
    _max?: SubjectMaxOrderByAggregateInput
    _min?: SubjectMinOrderByAggregateInput
  }

  export type SubjectScalarWhereWithAggregatesInput = {
    AND?: SubjectScalarWhereWithAggregatesInput | SubjectScalarWhereWithAggregatesInput[]
    OR?: SubjectScalarWhereWithAggregatesInput[]
    NOT?: SubjectScalarWhereWithAggregatesInput | SubjectScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"Subject"> | string
    name?: StringWithAggregatesFilter<"Subject"> | string
    classId?: StringWithAggregatesFilter<"Subject"> | string
    classArmId?: StringNullableWithAggregatesFilter<"Subject"> | string | null
    status?: StringWithAggregatesFilter<"Subject"> | string
  }

  export type ScoreWhereInput = {
    AND?: ScoreWhereInput | ScoreWhereInput[]
    OR?: ScoreWhereInput[]
    NOT?: ScoreWhereInput | ScoreWhereInput[]
    id?: StringFilter<"Score"> | string
    studentId?: StringFilter<"Score"> | string
    subjectId?: StringFilter<"Score"> | string
    caScore?: FloatNullableFilter<"Score"> | number | null
    examScore?: FloatNullableFilter<"Score"> | number | null
    totalScore?: FloatNullableFilter<"Score"> | number | null
    createdAt?: DateTimeFilter<"Score"> | Date | string
    updatedAt?: DateTimeFilter<"Score"> | Date | string
    sessionId?: StringFilter<"Score"> | string
    termId?: StringFilter<"Score"> | string
    session?: XOR<AcademicSessionScalarRelationFilter, AcademicSessionWhereInput>
    student?: XOR<StudentProfileScalarRelationFilter, StudentProfileWhereInput>
    subject?: XOR<SubjectScalarRelationFilter, SubjectWhereInput>
    term?: XOR<AcademicTermScalarRelationFilter, AcademicTermWhereInput>
  }

  export type ScoreOrderByWithRelationInput = {
    id?: SortOrder
    studentId?: SortOrder
    subjectId?: SortOrder
    caScore?: SortOrderInput | SortOrder
    examScore?: SortOrderInput | SortOrder
    totalScore?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    sessionId?: SortOrder
    termId?: SortOrder
    session?: AcademicSessionOrderByWithRelationInput
    student?: StudentProfileOrderByWithRelationInput
    subject?: SubjectOrderByWithRelationInput
    term?: AcademicTermOrderByWithRelationInput
  }

  export type ScoreWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    studentId_subjectId_termId_sessionId?: ScoreStudentIdSubjectIdTermIdSessionIdCompoundUniqueInput
    AND?: ScoreWhereInput | ScoreWhereInput[]
    OR?: ScoreWhereInput[]
    NOT?: ScoreWhereInput | ScoreWhereInput[]
    studentId?: StringFilter<"Score"> | string
    subjectId?: StringFilter<"Score"> | string
    caScore?: FloatNullableFilter<"Score"> | number | null
    examScore?: FloatNullableFilter<"Score"> | number | null
    totalScore?: FloatNullableFilter<"Score"> | number | null
    createdAt?: DateTimeFilter<"Score"> | Date | string
    updatedAt?: DateTimeFilter<"Score"> | Date | string
    sessionId?: StringFilter<"Score"> | string
    termId?: StringFilter<"Score"> | string
    session?: XOR<AcademicSessionScalarRelationFilter, AcademicSessionWhereInput>
    student?: XOR<StudentProfileScalarRelationFilter, StudentProfileWhereInput>
    subject?: XOR<SubjectScalarRelationFilter, SubjectWhereInput>
    term?: XOR<AcademicTermScalarRelationFilter, AcademicTermWhereInput>
  }, "id" | "studentId_subjectId_termId_sessionId">

  export type ScoreOrderByWithAggregationInput = {
    id?: SortOrder
    studentId?: SortOrder
    subjectId?: SortOrder
    caScore?: SortOrderInput | SortOrder
    examScore?: SortOrderInput | SortOrder
    totalScore?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    sessionId?: SortOrder
    termId?: SortOrder
    _count?: ScoreCountOrderByAggregateInput
    _avg?: ScoreAvgOrderByAggregateInput
    _max?: ScoreMaxOrderByAggregateInput
    _min?: ScoreMinOrderByAggregateInput
    _sum?: ScoreSumOrderByAggregateInput
  }

  export type ScoreScalarWhereWithAggregatesInput = {
    AND?: ScoreScalarWhereWithAggregatesInput | ScoreScalarWhereWithAggregatesInput[]
    OR?: ScoreScalarWhereWithAggregatesInput[]
    NOT?: ScoreScalarWhereWithAggregatesInput | ScoreScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"Score"> | string
    studentId?: StringWithAggregatesFilter<"Score"> | string
    subjectId?: StringWithAggregatesFilter<"Score"> | string
    caScore?: FloatNullableWithAggregatesFilter<"Score"> | number | null
    examScore?: FloatNullableWithAggregatesFilter<"Score"> | number | null
    totalScore?: FloatNullableWithAggregatesFilter<"Score"> | number | null
    createdAt?: DateTimeWithAggregatesFilter<"Score"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"Score"> | Date | string
    sessionId?: StringWithAggregatesFilter<"Score"> | string
    termId?: StringWithAggregatesFilter<"Score"> | string
  }

  export type SchoolCreateInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionCreateNestedManyWithoutSchoolInput
    terms?: AcademicTermCreateNestedManyWithoutSchoolInput
    classes?: ClassCreateNestedManyWithoutSchoolInput
    users?: UserCreateNestedManyWithoutSchoolInput
  }

  export type SchoolUncheckedCreateInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionUncheckedCreateNestedManyWithoutSchoolInput
    terms?: AcademicTermUncheckedCreateNestedManyWithoutSchoolInput
    classes?: ClassUncheckedCreateNestedManyWithoutSchoolInput
    users?: UserUncheckedCreateNestedManyWithoutSchoolInput
  }

  export type SchoolUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUpdateManyWithoutSchoolNestedInput
    terms?: AcademicTermUpdateManyWithoutSchoolNestedInput
    classes?: ClassUpdateManyWithoutSchoolNestedInput
    users?: UserUpdateManyWithoutSchoolNestedInput
  }

  export type SchoolUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUncheckedUpdateManyWithoutSchoolNestedInput
    terms?: AcademicTermUncheckedUpdateManyWithoutSchoolNestedInput
    classes?: ClassUncheckedUpdateManyWithoutSchoolNestedInput
    users?: UserUncheckedUpdateManyWithoutSchoolNestedInput
  }

  export type SchoolCreateManyInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type SchoolUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type SchoolUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserCreateInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    studentProfile?: StudentProfileCreateNestedOneWithoutUserInput
    teacherProfile?: TeacherProfileCreateNestedOneWithoutUserInput
    school?: SchoolCreateNestedOneWithoutUsersInput
  }

  export type UserUncheckedCreateInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    schoolId?: string | null
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    studentProfile?: StudentProfileUncheckedCreateNestedOneWithoutUserInput
    teacherProfile?: TeacherProfileUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    studentProfile?: StudentProfileUpdateOneWithoutUserNestedInput
    teacherProfile?: TeacherProfileUpdateOneWithoutUserNestedInput
    school?: SchoolUpdateOneWithoutUsersNestedInput
  }

  export type UserUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    schoolId?: NullableStringFieldUpdateOperationsInput | string | null
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    studentProfile?: StudentProfileUncheckedUpdateOneWithoutUserNestedInput
    teacherProfile?: TeacherProfileUncheckedUpdateOneWithoutUserNestedInput
  }

  export type UserCreateManyInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    schoolId?: string | null
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type UserUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    schoolId?: NullableStringFieldUpdateOperationsInput | string | null
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherProfileCreateInput = {
    id?: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    user: UserCreateNestedOneWithoutTeacherProfileInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutTeacherInput
    classTeacherRoles?: ClassTeacherCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileUncheckedCreateInput = {
    id?: string
    userId: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutTeacherInput
    classTeacherRoles?: ClassTeacherUncheckedCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    user?: UserUpdateOneRequiredWithoutTeacherProfileNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutTeacherNestedInput
    classTeacherRoles?: ClassTeacherUpdateManyWithoutTeacherNestedInput
  }

  export type TeacherProfileUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutTeacherNestedInput
    classTeacherRoles?: ClassTeacherUncheckedUpdateManyWithoutTeacherNestedInput
  }

  export type TeacherProfileCreateManyInput = {
    id?: string
    userId: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
  }

  export type TeacherProfileUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type TeacherProfileUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type TeacherSubjectCreateInput = {
    id?: string
    createdAt?: Date | string
    teacher: TeacherProfileCreateNestedOneWithoutSubjectAssignmentsInput
    subject: SubjectCreateNestedOneWithoutTeacherAssignmentsInput
    class: ClassCreateNestedOneWithoutSubjectAssignmentsInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectAssignmentsInput
  }

  export type TeacherSubjectUncheckedCreateInput = {
    id?: string
    teacherId: string
    subjectId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type TeacherSubjectUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacher?: TeacherProfileUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
    subject?: SubjectUpdateOneRequiredWithoutTeacherAssignmentsNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectAssignmentsNestedInput
  }

  export type TeacherSubjectUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherSubjectCreateManyInput = {
    id?: string
    teacherId: string
    subjectId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type TeacherSubjectUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherSubjectUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherCreateInput = {
    id?: string
    createdAt?: Date | string
    teacher: TeacherProfileCreateNestedOneWithoutClassTeacherRolesInput
    class: ClassCreateNestedOneWithoutClassTeachersInput
    classArm?: ClassArmCreateNestedOneWithoutClassTeachersInput
  }

  export type ClassTeacherUncheckedCreateInput = {
    id?: string
    teacherId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type ClassTeacherUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacher?: TeacherProfileUpdateOneRequiredWithoutClassTeacherRolesNestedInput
    class?: ClassUpdateOneRequiredWithoutClassTeachersNestedInput
    classArm?: ClassArmUpdateOneWithoutClassTeachersNestedInput
  }

  export type ClassTeacherUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherCreateManyInput = {
    id?: string
    teacherId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type ClassTeacherUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type StudentProfileCreateInput = {
    id?: string
    admissionNumber: string
    status?: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreCreateNestedManyWithoutStudentInput
    class: ClassCreateNestedOneWithoutStudentsInput
    classArm?: ClassArmCreateNestedOneWithoutStudentsInput
    user: UserCreateNestedOneWithoutStudentProfileInput
  }

  export type StudentProfileUncheckedCreateInput = {
    id?: string
    userId: string
    admissionNumber: string
    status?: string
    classId: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    classArmId?: string | null
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreUncheckedCreateNestedManyWithoutStudentInput
  }

  export type StudentProfileUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUpdateManyWithoutStudentNestedInput
    class?: ClassUpdateOneRequiredWithoutStudentsNestedInput
    classArm?: ClassArmUpdateOneWithoutStudentsNestedInput
    user?: UserUpdateOneRequiredWithoutStudentProfileNestedInput
  }

  export type StudentProfileUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUncheckedUpdateManyWithoutStudentNestedInput
  }

  export type StudentProfileCreateManyInput = {
    id?: string
    userId: string
    admissionNumber: string
    status?: string
    classId: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    classArmId?: string | null
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
  }

  export type StudentProfileUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type StudentProfileUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type AcademicSessionCreateInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    school: SchoolCreateNestedOneWithoutSessionsInput
    terms?: AcademicTermCreateNestedManyWithoutSessionInput
    scores?: ScoreCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionUncheckedCreateInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    createdAt?: Date | string
    updatedAt?: Date | string
    terms?: AcademicTermUncheckedCreateNestedManyWithoutSessionInput
    scores?: ScoreUncheckedCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    school?: SchoolUpdateOneRequiredWithoutSessionsNestedInput
    terms?: AcademicTermUpdateManyWithoutSessionNestedInput
    scores?: ScoreUpdateManyWithoutSessionNestedInput
  }

  export type AcademicSessionUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    terms?: AcademicTermUncheckedUpdateManyWithoutSessionNestedInput
    scores?: ScoreUncheckedUpdateManyWithoutSessionNestedInput
  }

  export type AcademicSessionCreateManyInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AcademicSessionUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AcademicSessionUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AcademicTermCreateInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    school: SchoolCreateNestedOneWithoutTermsInput
    session: AcademicSessionCreateNestedOneWithoutTermsInput
    scores?: ScoreCreateNestedManyWithoutTermInput
  }

  export type AcademicTermUncheckedCreateInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    sessionId: string
    createdAt?: Date | string
    updatedAt?: Date | string
    scores?: ScoreUncheckedCreateNestedManyWithoutTermInput
  }

  export type AcademicTermUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    school?: SchoolUpdateOneRequiredWithoutTermsNestedInput
    session?: AcademicSessionUpdateOneRequiredWithoutTermsNestedInput
    scores?: ScoreUpdateManyWithoutTermNestedInput
  }

  export type AcademicTermUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    sessionId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    scores?: ScoreUncheckedUpdateManyWithoutTermNestedInput
  }

  export type AcademicTermCreateManyInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    sessionId: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AcademicTermUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AcademicTermUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    sessionId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassCreateInput = {
    id?: string
    name: string
    status?: string
    school: SchoolCreateNestedOneWithoutClassesInput
    students?: StudentProfileCreateNestedManyWithoutClassInput
    arms?: ClassArmCreateNestedManyWithoutClassInput
    subjects?: SubjectCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassInput
  }

  export type ClassUncheckedCreateInput = {
    id?: string
    name: string
    schoolId: string
    status?: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassInput
    arms?: ClassArmUncheckedCreateNestedManyWithoutClassInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassInput
  }

  export type ClassUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    school?: SchoolUpdateOneRequiredWithoutClassesNestedInput
    students?: StudentProfileUpdateManyWithoutClassNestedInput
    arms?: ClassArmUpdateManyWithoutClassNestedInput
    subjects?: SubjectUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    schoolId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassNestedInput
    arms?: ClassArmUncheckedUpdateManyWithoutClassNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassNestedInput
  }

  export type ClassCreateManyInput = {
    id?: string
    name: string
    schoolId: string
    status?: string
  }

  export type ClassUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
  }

  export type ClassUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    schoolId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
  }

  export type ClassArmCreateInput = {
    id?: string
    name: string
    class: ClassCreateNestedOneWithoutArmsInput
    students?: StudentProfileCreateNestedManyWithoutClassArmInput
    subjects?: SubjectCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmUncheckedCreateInput = {
    id?: string
    name: string
    classId: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassArmInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    class?: ClassUpdateOneRequiredWithoutArmsNestedInput
    students?: StudentProfileUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmCreateManyInput = {
    id?: string
    name: string
    classId: string
  }

  export type ClassArmUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
  }

  export type ClassArmUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
  }

  export type SubjectCreateInput = {
    id?: string
    name: string
    status?: string
    scores?: ScoreCreateNestedManyWithoutSubjectInput
    teacherAssignments?: TeacherSubjectCreateNestedManyWithoutSubjectInput
    class: ClassCreateNestedOneWithoutSubjectsInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectsInput
  }

  export type SubjectUncheckedCreateInput = {
    id?: string
    name: string
    classId: string
    classArmId?: string | null
    status?: string
    scores?: ScoreUncheckedCreateNestedManyWithoutSubjectInput
    teacherAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutSubjectInput
  }

  export type SubjectUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUpdateManyWithoutSubjectNestedInput
    teacherAssignments?: TeacherSubjectUpdateManyWithoutSubjectNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectsNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectsNestedInput
  }

  export type SubjectUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUncheckedUpdateManyWithoutSubjectNestedInput
    teacherAssignments?: TeacherSubjectUncheckedUpdateManyWithoutSubjectNestedInput
  }

  export type SubjectCreateManyInput = {
    id?: string
    name: string
    classId: string
    classArmId?: string | null
    status?: string
  }

  export type SubjectUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
  }

  export type SubjectUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
  }

  export type ScoreCreateInput = {
    id?: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    session: AcademicSessionCreateNestedOneWithoutScoresInput
    student: StudentProfileCreateNestedOneWithoutScoresInput
    subject: SubjectCreateNestedOneWithoutScoresInput
    term: AcademicTermCreateNestedOneWithoutScoresInput
  }

  export type ScoreUncheckedCreateInput = {
    id?: string
    studentId: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
    termId: string
  }

  export type ScoreUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    session?: AcademicSessionUpdateOneRequiredWithoutScoresNestedInput
    student?: StudentProfileUpdateOneRequiredWithoutScoresNestedInput
    subject?: SubjectUpdateOneRequiredWithoutScoresNestedInput
    term?: AcademicTermUpdateOneRequiredWithoutScoresNestedInput
  }

  export type ScoreUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type ScoreCreateManyInput = {
    id?: string
    studentId: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
    termId: string
  }

  export type ScoreUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScoreUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type StringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type StringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type DateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type AcademicSessionListRelationFilter = {
    every?: AcademicSessionWhereInput
    some?: AcademicSessionWhereInput
    none?: AcademicSessionWhereInput
  }

  export type AcademicTermListRelationFilter = {
    every?: AcademicTermWhereInput
    some?: AcademicTermWhereInput
    none?: AcademicTermWhereInput
  }

  export type ClassListRelationFilter = {
    every?: ClassWhereInput
    some?: ClassWhereInput
    none?: ClassWhereInput
  }

  export type UserListRelationFilter = {
    every?: UserWhereInput
    some?: UserWhereInput
    none?: UserWhereInput
  }

  export type SortOrderInput = {
    sort: SortOrder
    nulls?: NullsOrder
  }

  export type AcademicSessionOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type AcademicTermOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type ClassOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type UserOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type SchoolCountOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    subdomain?: SortOrder
    logoUrl?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type SchoolMaxOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    subdomain?: SortOrder
    logoUrl?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type SchoolMinOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    subdomain?: SortOrder
    logoUrl?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type StringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type StringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type DateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type EnumRoleFilter<$PrismaModel = never> = {
    equals?: $Enums.Role | EnumRoleFieldRefInput<$PrismaModel>
    in?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumRoleFilter<$PrismaModel> | $Enums.Role
  }

  export type BoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }

  export type StudentProfileNullableScalarRelationFilter = {
    is?: StudentProfileWhereInput | null
    isNot?: StudentProfileWhereInput | null
  }

  export type TeacherProfileNullableScalarRelationFilter = {
    is?: TeacherProfileWhereInput | null
    isNot?: TeacherProfileWhereInput | null
  }

  export type SchoolNullableScalarRelationFilter = {
    is?: SchoolWhereInput | null
    isNot?: SchoolWhereInput | null
  }

  export type UserCountOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    email?: SortOrder
    hashedPassword?: SortOrder
    role?: SortOrder
    schoolId?: SortOrder
    mustChangePassword?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type UserMaxOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    email?: SortOrder
    hashedPassword?: SortOrder
    role?: SortOrder
    schoolId?: SortOrder
    mustChangePassword?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type UserMinOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    email?: SortOrder
    hashedPassword?: SortOrder
    role?: SortOrder
    schoolId?: SortOrder
    mustChangePassword?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type EnumRoleWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.Role | EnumRoleFieldRefInput<$PrismaModel>
    in?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumRoleWithAggregatesFilter<$PrismaModel> | $Enums.Role
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumRoleFilter<$PrismaModel>
    _max?: NestedEnumRoleFilter<$PrismaModel>
  }

  export type BoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }

  export type UserScalarRelationFilter = {
    is?: UserWhereInput
    isNot?: UserWhereInput
  }

  export type TeacherSubjectListRelationFilter = {
    every?: TeacherSubjectWhereInput
    some?: TeacherSubjectWhereInput
    none?: TeacherSubjectWhereInput
  }

  export type ClassTeacherListRelationFilter = {
    every?: ClassTeacherWhereInput
    some?: ClassTeacherWhereInput
    none?: ClassTeacherWhereInput
  }

  export type TeacherSubjectOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type ClassTeacherOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type TeacherProfileCountOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    phone?: SortOrder
    gender?: SortOrder
    address?: SortOrder
  }

  export type TeacherProfileMaxOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    phone?: SortOrder
    gender?: SortOrder
    address?: SortOrder
  }

  export type TeacherProfileMinOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    phone?: SortOrder
    gender?: SortOrder
    address?: SortOrder
  }

  export type TeacherProfileScalarRelationFilter = {
    is?: TeacherProfileWhereInput
    isNot?: TeacherProfileWhereInput
  }

  export type SubjectScalarRelationFilter = {
    is?: SubjectWhereInput
    isNot?: SubjectWhereInput
  }

  export type ClassScalarRelationFilter = {
    is?: ClassWhereInput
    isNot?: ClassWhereInput
  }

  export type ClassArmNullableScalarRelationFilter = {
    is?: ClassArmWhereInput | null
    isNot?: ClassArmWhereInput | null
  }

  export type TeacherSubjectTeacherIdSubjectIdClassIdClassArmIdCompoundUniqueInput = {
    teacherId: string
    subjectId: string
    classId: string
    classArmId: string
  }

  export type TeacherSubjectCountOrderByAggregateInput = {
    id?: SortOrder
    teacherId?: SortOrder
    subjectId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    createdAt?: SortOrder
  }

  export type TeacherSubjectMaxOrderByAggregateInput = {
    id?: SortOrder
    teacherId?: SortOrder
    subjectId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    createdAt?: SortOrder
  }

  export type TeacherSubjectMinOrderByAggregateInput = {
    id?: SortOrder
    teacherId?: SortOrder
    subjectId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    createdAt?: SortOrder
  }

  export type ClassTeacherCountOrderByAggregateInput = {
    id?: SortOrder
    teacherId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    createdAt?: SortOrder
  }

  export type ClassTeacherMaxOrderByAggregateInput = {
    id?: SortOrder
    teacherId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    createdAt?: SortOrder
  }

  export type ClassTeacherMinOrderByAggregateInput = {
    id?: SortOrder
    teacherId?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    createdAt?: SortOrder
  }

  export type ScoreListRelationFilter = {
    every?: ScoreWhereInput
    some?: ScoreWhereInput
    none?: ScoreWhereInput
  }

  export type ScoreOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type StudentProfileAdmissionNumberClassIdCompoundUniqueInput = {
    admissionNumber: string
    classId: string
  }

  export type StudentProfileCountOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    admissionNumber?: SortOrder
    status?: SortOrder
    classId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    middleName?: SortOrder
    gender?: SortOrder
    dateOfBirth?: SortOrder
    classArmId?: SortOrder
    enrollmentDate?: SortOrder
    parentName?: SortOrder
    parentPhone?: SortOrder
    parentEmail?: SortOrder
    parentAddress?: SortOrder
    passportPhoto?: SortOrder
  }

  export type StudentProfileMaxOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    admissionNumber?: SortOrder
    status?: SortOrder
    classId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    middleName?: SortOrder
    gender?: SortOrder
    dateOfBirth?: SortOrder
    classArmId?: SortOrder
    enrollmentDate?: SortOrder
    parentName?: SortOrder
    parentPhone?: SortOrder
    parentEmail?: SortOrder
    parentAddress?: SortOrder
    passportPhoto?: SortOrder
  }

  export type StudentProfileMinOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    admissionNumber?: SortOrder
    status?: SortOrder
    classId?: SortOrder
    firstName?: SortOrder
    lastName?: SortOrder
    middleName?: SortOrder
    gender?: SortOrder
    dateOfBirth?: SortOrder
    classArmId?: SortOrder
    enrollmentDate?: SortOrder
    parentName?: SortOrder
    parentPhone?: SortOrder
    parentEmail?: SortOrder
    parentAddress?: SortOrder
    passportPhoto?: SortOrder
  }

  export type SchoolScalarRelationFilter = {
    is?: SchoolWhereInput
    isNot?: SchoolWhereInput
  }

  export type AcademicSessionNameSchoolIdCompoundUniqueInput = {
    name: string
    schoolId: string
  }

  export type AcademicSessionCountOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AcademicSessionMaxOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AcademicSessionMinOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AcademicSessionScalarRelationFilter = {
    is?: AcademicSessionWhereInput
    isNot?: AcademicSessionWhereInput
  }

  export type AcademicTermNameSessionIdCompoundUniqueInput = {
    name: string
    sessionId: string
  }

  export type AcademicTermCountOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    sessionId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AcademicTermMaxOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    sessionId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AcademicTermMinOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    startDate?: SortOrder
    endDate?: SortOrder
    isActive?: SortOrder
    schoolId?: SortOrder
    sessionId?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type StudentProfileListRelationFilter = {
    every?: StudentProfileWhereInput
    some?: StudentProfileWhereInput
    none?: StudentProfileWhereInput
  }

  export type ClassArmListRelationFilter = {
    every?: ClassArmWhereInput
    some?: ClassArmWhereInput
    none?: ClassArmWhereInput
  }

  export type SubjectListRelationFilter = {
    every?: SubjectWhereInput
    some?: SubjectWhereInput
    none?: SubjectWhereInput
  }

  export type StudentProfileOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type ClassArmOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type SubjectOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type ClassNameSchoolIdCompoundUniqueInput = {
    name: string
    schoolId: string
  }

  export type ClassCountOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    schoolId?: SortOrder
    status?: SortOrder
  }

  export type ClassMaxOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    schoolId?: SortOrder
    status?: SortOrder
  }

  export type ClassMinOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    schoolId?: SortOrder
    status?: SortOrder
  }

  export type ClassArmNameClassIdCompoundUniqueInput = {
    name: string
    classId: string
  }

  export type ClassArmCountOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
  }

  export type ClassArmMaxOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
  }

  export type ClassArmMinOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
  }

  export type SubjectCountOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    status?: SortOrder
  }

  export type SubjectMaxOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    status?: SortOrder
  }

  export type SubjectMinOrderByAggregateInput = {
    id?: SortOrder
    name?: SortOrder
    classId?: SortOrder
    classArmId?: SortOrder
    status?: SortOrder
  }

  export type FloatNullableFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableFilter<$PrismaModel> | number | null
  }

  export type StudentProfileScalarRelationFilter = {
    is?: StudentProfileWhereInput
    isNot?: StudentProfileWhereInput
  }

  export type AcademicTermScalarRelationFilter = {
    is?: AcademicTermWhereInput
    isNot?: AcademicTermWhereInput
  }

  export type ScoreStudentIdSubjectIdTermIdSessionIdCompoundUniqueInput = {
    studentId: string
    subjectId: string
    termId: string
    sessionId: string
  }

  export type ScoreCountOrderByAggregateInput = {
    id?: SortOrder
    studentId?: SortOrder
    subjectId?: SortOrder
    caScore?: SortOrder
    examScore?: SortOrder
    totalScore?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    sessionId?: SortOrder
    termId?: SortOrder
  }

  export type ScoreAvgOrderByAggregateInput = {
    caScore?: SortOrder
    examScore?: SortOrder
    totalScore?: SortOrder
  }

  export type ScoreMaxOrderByAggregateInput = {
    id?: SortOrder
    studentId?: SortOrder
    subjectId?: SortOrder
    caScore?: SortOrder
    examScore?: SortOrder
    totalScore?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    sessionId?: SortOrder
    termId?: SortOrder
  }

  export type ScoreMinOrderByAggregateInput = {
    id?: SortOrder
    studentId?: SortOrder
    subjectId?: SortOrder
    caScore?: SortOrder
    examScore?: SortOrder
    totalScore?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    sessionId?: SortOrder
    termId?: SortOrder
  }

  export type ScoreSumOrderByAggregateInput = {
    caScore?: SortOrder
    examScore?: SortOrder
    totalScore?: SortOrder
  }

  export type FloatNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedFloatNullableFilter<$PrismaModel>
    _min?: NestedFloatNullableFilter<$PrismaModel>
    _max?: NestedFloatNullableFilter<$PrismaModel>
  }

  export type AcademicSessionCreateNestedManyWithoutSchoolInput = {
    create?: XOR<AcademicSessionCreateWithoutSchoolInput, AcademicSessionUncheckedCreateWithoutSchoolInput> | AcademicSessionCreateWithoutSchoolInput[] | AcademicSessionUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutSchoolInput | AcademicSessionCreateOrConnectWithoutSchoolInput[]
    createMany?: AcademicSessionCreateManySchoolInputEnvelope
    connect?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
  }

  export type AcademicTermCreateNestedManyWithoutSchoolInput = {
    create?: XOR<AcademicTermCreateWithoutSchoolInput, AcademicTermUncheckedCreateWithoutSchoolInput> | AcademicTermCreateWithoutSchoolInput[] | AcademicTermUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSchoolInput | AcademicTermCreateOrConnectWithoutSchoolInput[]
    createMany?: AcademicTermCreateManySchoolInputEnvelope
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
  }

  export type ClassCreateNestedManyWithoutSchoolInput = {
    create?: XOR<ClassCreateWithoutSchoolInput, ClassUncheckedCreateWithoutSchoolInput> | ClassCreateWithoutSchoolInput[] | ClassUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: ClassCreateOrConnectWithoutSchoolInput | ClassCreateOrConnectWithoutSchoolInput[]
    createMany?: ClassCreateManySchoolInputEnvelope
    connect?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
  }

  export type UserCreateNestedManyWithoutSchoolInput = {
    create?: XOR<UserCreateWithoutSchoolInput, UserUncheckedCreateWithoutSchoolInput> | UserCreateWithoutSchoolInput[] | UserUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: UserCreateOrConnectWithoutSchoolInput | UserCreateOrConnectWithoutSchoolInput[]
    createMany?: UserCreateManySchoolInputEnvelope
    connect?: UserWhereUniqueInput | UserWhereUniqueInput[]
  }

  export type AcademicSessionUncheckedCreateNestedManyWithoutSchoolInput = {
    create?: XOR<AcademicSessionCreateWithoutSchoolInput, AcademicSessionUncheckedCreateWithoutSchoolInput> | AcademicSessionCreateWithoutSchoolInput[] | AcademicSessionUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutSchoolInput | AcademicSessionCreateOrConnectWithoutSchoolInput[]
    createMany?: AcademicSessionCreateManySchoolInputEnvelope
    connect?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
  }

  export type AcademicTermUncheckedCreateNestedManyWithoutSchoolInput = {
    create?: XOR<AcademicTermCreateWithoutSchoolInput, AcademicTermUncheckedCreateWithoutSchoolInput> | AcademicTermCreateWithoutSchoolInput[] | AcademicTermUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSchoolInput | AcademicTermCreateOrConnectWithoutSchoolInput[]
    createMany?: AcademicTermCreateManySchoolInputEnvelope
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
  }

  export type ClassUncheckedCreateNestedManyWithoutSchoolInput = {
    create?: XOR<ClassCreateWithoutSchoolInput, ClassUncheckedCreateWithoutSchoolInput> | ClassCreateWithoutSchoolInput[] | ClassUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: ClassCreateOrConnectWithoutSchoolInput | ClassCreateOrConnectWithoutSchoolInput[]
    createMany?: ClassCreateManySchoolInputEnvelope
    connect?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
  }

  export type UserUncheckedCreateNestedManyWithoutSchoolInput = {
    create?: XOR<UserCreateWithoutSchoolInput, UserUncheckedCreateWithoutSchoolInput> | UserCreateWithoutSchoolInput[] | UserUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: UserCreateOrConnectWithoutSchoolInput | UserCreateOrConnectWithoutSchoolInput[]
    createMany?: UserCreateManySchoolInputEnvelope
    connect?: UserWhereUniqueInput | UserWhereUniqueInput[]
  }

  export type StringFieldUpdateOperationsInput = {
    set?: string
  }

  export type NullableStringFieldUpdateOperationsInput = {
    set?: string | null
  }

  export type DateTimeFieldUpdateOperationsInput = {
    set?: Date | string
  }

  export type AcademicSessionUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<AcademicSessionCreateWithoutSchoolInput, AcademicSessionUncheckedCreateWithoutSchoolInput> | AcademicSessionCreateWithoutSchoolInput[] | AcademicSessionUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutSchoolInput | AcademicSessionCreateOrConnectWithoutSchoolInput[]
    upsert?: AcademicSessionUpsertWithWhereUniqueWithoutSchoolInput | AcademicSessionUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: AcademicSessionCreateManySchoolInputEnvelope
    set?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    disconnect?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    delete?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    connect?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    update?: AcademicSessionUpdateWithWhereUniqueWithoutSchoolInput | AcademicSessionUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: AcademicSessionUpdateManyWithWhereWithoutSchoolInput | AcademicSessionUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: AcademicSessionScalarWhereInput | AcademicSessionScalarWhereInput[]
  }

  export type AcademicTermUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<AcademicTermCreateWithoutSchoolInput, AcademicTermUncheckedCreateWithoutSchoolInput> | AcademicTermCreateWithoutSchoolInput[] | AcademicTermUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSchoolInput | AcademicTermCreateOrConnectWithoutSchoolInput[]
    upsert?: AcademicTermUpsertWithWhereUniqueWithoutSchoolInput | AcademicTermUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: AcademicTermCreateManySchoolInputEnvelope
    set?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    disconnect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    delete?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    update?: AcademicTermUpdateWithWhereUniqueWithoutSchoolInput | AcademicTermUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: AcademicTermUpdateManyWithWhereWithoutSchoolInput | AcademicTermUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: AcademicTermScalarWhereInput | AcademicTermScalarWhereInput[]
  }

  export type ClassUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<ClassCreateWithoutSchoolInput, ClassUncheckedCreateWithoutSchoolInput> | ClassCreateWithoutSchoolInput[] | ClassUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: ClassCreateOrConnectWithoutSchoolInput | ClassCreateOrConnectWithoutSchoolInput[]
    upsert?: ClassUpsertWithWhereUniqueWithoutSchoolInput | ClassUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: ClassCreateManySchoolInputEnvelope
    set?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    disconnect?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    delete?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    connect?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    update?: ClassUpdateWithWhereUniqueWithoutSchoolInput | ClassUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: ClassUpdateManyWithWhereWithoutSchoolInput | ClassUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: ClassScalarWhereInput | ClassScalarWhereInput[]
  }

  export type UserUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<UserCreateWithoutSchoolInput, UserUncheckedCreateWithoutSchoolInput> | UserCreateWithoutSchoolInput[] | UserUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: UserCreateOrConnectWithoutSchoolInput | UserCreateOrConnectWithoutSchoolInput[]
    upsert?: UserUpsertWithWhereUniqueWithoutSchoolInput | UserUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: UserCreateManySchoolInputEnvelope
    set?: UserWhereUniqueInput | UserWhereUniqueInput[]
    disconnect?: UserWhereUniqueInput | UserWhereUniqueInput[]
    delete?: UserWhereUniqueInput | UserWhereUniqueInput[]
    connect?: UserWhereUniqueInput | UserWhereUniqueInput[]
    update?: UserUpdateWithWhereUniqueWithoutSchoolInput | UserUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: UserUpdateManyWithWhereWithoutSchoolInput | UserUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: UserScalarWhereInput | UserScalarWhereInput[]
  }

  export type AcademicSessionUncheckedUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<AcademicSessionCreateWithoutSchoolInput, AcademicSessionUncheckedCreateWithoutSchoolInput> | AcademicSessionCreateWithoutSchoolInput[] | AcademicSessionUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutSchoolInput | AcademicSessionCreateOrConnectWithoutSchoolInput[]
    upsert?: AcademicSessionUpsertWithWhereUniqueWithoutSchoolInput | AcademicSessionUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: AcademicSessionCreateManySchoolInputEnvelope
    set?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    disconnect?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    delete?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    connect?: AcademicSessionWhereUniqueInput | AcademicSessionWhereUniqueInput[]
    update?: AcademicSessionUpdateWithWhereUniqueWithoutSchoolInput | AcademicSessionUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: AcademicSessionUpdateManyWithWhereWithoutSchoolInput | AcademicSessionUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: AcademicSessionScalarWhereInput | AcademicSessionScalarWhereInput[]
  }

  export type AcademicTermUncheckedUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<AcademicTermCreateWithoutSchoolInput, AcademicTermUncheckedCreateWithoutSchoolInput> | AcademicTermCreateWithoutSchoolInput[] | AcademicTermUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSchoolInput | AcademicTermCreateOrConnectWithoutSchoolInput[]
    upsert?: AcademicTermUpsertWithWhereUniqueWithoutSchoolInput | AcademicTermUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: AcademicTermCreateManySchoolInputEnvelope
    set?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    disconnect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    delete?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    update?: AcademicTermUpdateWithWhereUniqueWithoutSchoolInput | AcademicTermUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: AcademicTermUpdateManyWithWhereWithoutSchoolInput | AcademicTermUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: AcademicTermScalarWhereInput | AcademicTermScalarWhereInput[]
  }

  export type ClassUncheckedUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<ClassCreateWithoutSchoolInput, ClassUncheckedCreateWithoutSchoolInput> | ClassCreateWithoutSchoolInput[] | ClassUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: ClassCreateOrConnectWithoutSchoolInput | ClassCreateOrConnectWithoutSchoolInput[]
    upsert?: ClassUpsertWithWhereUniqueWithoutSchoolInput | ClassUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: ClassCreateManySchoolInputEnvelope
    set?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    disconnect?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    delete?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    connect?: ClassWhereUniqueInput | ClassWhereUniqueInput[]
    update?: ClassUpdateWithWhereUniqueWithoutSchoolInput | ClassUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: ClassUpdateManyWithWhereWithoutSchoolInput | ClassUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: ClassScalarWhereInput | ClassScalarWhereInput[]
  }

  export type UserUncheckedUpdateManyWithoutSchoolNestedInput = {
    create?: XOR<UserCreateWithoutSchoolInput, UserUncheckedCreateWithoutSchoolInput> | UserCreateWithoutSchoolInput[] | UserUncheckedCreateWithoutSchoolInput[]
    connectOrCreate?: UserCreateOrConnectWithoutSchoolInput | UserCreateOrConnectWithoutSchoolInput[]
    upsert?: UserUpsertWithWhereUniqueWithoutSchoolInput | UserUpsertWithWhereUniqueWithoutSchoolInput[]
    createMany?: UserCreateManySchoolInputEnvelope
    set?: UserWhereUniqueInput | UserWhereUniqueInput[]
    disconnect?: UserWhereUniqueInput | UserWhereUniqueInput[]
    delete?: UserWhereUniqueInput | UserWhereUniqueInput[]
    connect?: UserWhereUniqueInput | UserWhereUniqueInput[]
    update?: UserUpdateWithWhereUniqueWithoutSchoolInput | UserUpdateWithWhereUniqueWithoutSchoolInput[]
    updateMany?: UserUpdateManyWithWhereWithoutSchoolInput | UserUpdateManyWithWhereWithoutSchoolInput[]
    deleteMany?: UserScalarWhereInput | UserScalarWhereInput[]
  }

  export type StudentProfileCreateNestedOneWithoutUserInput = {
    create?: XOR<StudentProfileCreateWithoutUserInput, StudentProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: StudentProfileCreateOrConnectWithoutUserInput
    connect?: StudentProfileWhereUniqueInput
  }

  export type TeacherProfileCreateNestedOneWithoutUserInput = {
    create?: XOR<TeacherProfileCreateWithoutUserInput, TeacherProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutUserInput
    connect?: TeacherProfileWhereUniqueInput
  }

  export type SchoolCreateNestedOneWithoutUsersInput = {
    create?: XOR<SchoolCreateWithoutUsersInput, SchoolUncheckedCreateWithoutUsersInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutUsersInput
    connect?: SchoolWhereUniqueInput
  }

  export type StudentProfileUncheckedCreateNestedOneWithoutUserInput = {
    create?: XOR<StudentProfileCreateWithoutUserInput, StudentProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: StudentProfileCreateOrConnectWithoutUserInput
    connect?: StudentProfileWhereUniqueInput
  }

  export type TeacherProfileUncheckedCreateNestedOneWithoutUserInput = {
    create?: XOR<TeacherProfileCreateWithoutUserInput, TeacherProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutUserInput
    connect?: TeacherProfileWhereUniqueInput
  }

  export type EnumRoleFieldUpdateOperationsInput = {
    set?: $Enums.Role
  }

  export type BoolFieldUpdateOperationsInput = {
    set?: boolean
  }

  export type StudentProfileUpdateOneWithoutUserNestedInput = {
    create?: XOR<StudentProfileCreateWithoutUserInput, StudentProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: StudentProfileCreateOrConnectWithoutUserInput
    upsert?: StudentProfileUpsertWithoutUserInput
    disconnect?: StudentProfileWhereInput | boolean
    delete?: StudentProfileWhereInput | boolean
    connect?: StudentProfileWhereUniqueInput
    update?: XOR<XOR<StudentProfileUpdateToOneWithWhereWithoutUserInput, StudentProfileUpdateWithoutUserInput>, StudentProfileUncheckedUpdateWithoutUserInput>
  }

  export type TeacherProfileUpdateOneWithoutUserNestedInput = {
    create?: XOR<TeacherProfileCreateWithoutUserInput, TeacherProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutUserInput
    upsert?: TeacherProfileUpsertWithoutUserInput
    disconnect?: TeacherProfileWhereInput | boolean
    delete?: TeacherProfileWhereInput | boolean
    connect?: TeacherProfileWhereUniqueInput
    update?: XOR<XOR<TeacherProfileUpdateToOneWithWhereWithoutUserInput, TeacherProfileUpdateWithoutUserInput>, TeacherProfileUncheckedUpdateWithoutUserInput>
  }

  export type SchoolUpdateOneWithoutUsersNestedInput = {
    create?: XOR<SchoolCreateWithoutUsersInput, SchoolUncheckedCreateWithoutUsersInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutUsersInput
    upsert?: SchoolUpsertWithoutUsersInput
    disconnect?: SchoolWhereInput | boolean
    delete?: SchoolWhereInput | boolean
    connect?: SchoolWhereUniqueInput
    update?: XOR<XOR<SchoolUpdateToOneWithWhereWithoutUsersInput, SchoolUpdateWithoutUsersInput>, SchoolUncheckedUpdateWithoutUsersInput>
  }

  export type StudentProfileUncheckedUpdateOneWithoutUserNestedInput = {
    create?: XOR<StudentProfileCreateWithoutUserInput, StudentProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: StudentProfileCreateOrConnectWithoutUserInput
    upsert?: StudentProfileUpsertWithoutUserInput
    disconnect?: StudentProfileWhereInput | boolean
    delete?: StudentProfileWhereInput | boolean
    connect?: StudentProfileWhereUniqueInput
    update?: XOR<XOR<StudentProfileUpdateToOneWithWhereWithoutUserInput, StudentProfileUpdateWithoutUserInput>, StudentProfileUncheckedUpdateWithoutUserInput>
  }

  export type TeacherProfileUncheckedUpdateOneWithoutUserNestedInput = {
    create?: XOR<TeacherProfileCreateWithoutUserInput, TeacherProfileUncheckedCreateWithoutUserInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutUserInput
    upsert?: TeacherProfileUpsertWithoutUserInput
    disconnect?: TeacherProfileWhereInput | boolean
    delete?: TeacherProfileWhereInput | boolean
    connect?: TeacherProfileWhereUniqueInput
    update?: XOR<XOR<TeacherProfileUpdateToOneWithWhereWithoutUserInput, TeacherProfileUpdateWithoutUserInput>, TeacherProfileUncheckedUpdateWithoutUserInput>
  }

  export type UserCreateNestedOneWithoutTeacherProfileInput = {
    create?: XOR<UserCreateWithoutTeacherProfileInput, UserUncheckedCreateWithoutTeacherProfileInput>
    connectOrCreate?: UserCreateOrConnectWithoutTeacherProfileInput
    connect?: UserWhereUniqueInput
  }

  export type TeacherSubjectCreateNestedManyWithoutTeacherInput = {
    create?: XOR<TeacherSubjectCreateWithoutTeacherInput, TeacherSubjectUncheckedCreateWithoutTeacherInput> | TeacherSubjectCreateWithoutTeacherInput[] | TeacherSubjectUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutTeacherInput | TeacherSubjectCreateOrConnectWithoutTeacherInput[]
    createMany?: TeacherSubjectCreateManyTeacherInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ClassTeacherCreateNestedManyWithoutTeacherInput = {
    create?: XOR<ClassTeacherCreateWithoutTeacherInput, ClassTeacherUncheckedCreateWithoutTeacherInput> | ClassTeacherCreateWithoutTeacherInput[] | ClassTeacherUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutTeacherInput | ClassTeacherCreateOrConnectWithoutTeacherInput[]
    createMany?: ClassTeacherCreateManyTeacherInputEnvelope
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
  }

  export type TeacherSubjectUncheckedCreateNestedManyWithoutTeacherInput = {
    create?: XOR<TeacherSubjectCreateWithoutTeacherInput, TeacherSubjectUncheckedCreateWithoutTeacherInput> | TeacherSubjectCreateWithoutTeacherInput[] | TeacherSubjectUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutTeacherInput | TeacherSubjectCreateOrConnectWithoutTeacherInput[]
    createMany?: TeacherSubjectCreateManyTeacherInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ClassTeacherUncheckedCreateNestedManyWithoutTeacherInput = {
    create?: XOR<ClassTeacherCreateWithoutTeacherInput, ClassTeacherUncheckedCreateWithoutTeacherInput> | ClassTeacherCreateWithoutTeacherInput[] | ClassTeacherUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutTeacherInput | ClassTeacherCreateOrConnectWithoutTeacherInput[]
    createMany?: ClassTeacherCreateManyTeacherInputEnvelope
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
  }

  export type UserUpdateOneRequiredWithoutTeacherProfileNestedInput = {
    create?: XOR<UserCreateWithoutTeacherProfileInput, UserUncheckedCreateWithoutTeacherProfileInput>
    connectOrCreate?: UserCreateOrConnectWithoutTeacherProfileInput
    upsert?: UserUpsertWithoutTeacherProfileInput
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutTeacherProfileInput, UserUpdateWithoutTeacherProfileInput>, UserUncheckedUpdateWithoutTeacherProfileInput>
  }

  export type TeacherSubjectUpdateManyWithoutTeacherNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutTeacherInput, TeacherSubjectUncheckedCreateWithoutTeacherInput> | TeacherSubjectCreateWithoutTeacherInput[] | TeacherSubjectUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutTeacherInput | TeacherSubjectCreateOrConnectWithoutTeacherInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutTeacherInput | TeacherSubjectUpsertWithWhereUniqueWithoutTeacherInput[]
    createMany?: TeacherSubjectCreateManyTeacherInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutTeacherInput | TeacherSubjectUpdateWithWhereUniqueWithoutTeacherInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutTeacherInput | TeacherSubjectUpdateManyWithWhereWithoutTeacherInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type ClassTeacherUpdateManyWithoutTeacherNestedInput = {
    create?: XOR<ClassTeacherCreateWithoutTeacherInput, ClassTeacherUncheckedCreateWithoutTeacherInput> | ClassTeacherCreateWithoutTeacherInput[] | ClassTeacherUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutTeacherInput | ClassTeacherCreateOrConnectWithoutTeacherInput[]
    upsert?: ClassTeacherUpsertWithWhereUniqueWithoutTeacherInput | ClassTeacherUpsertWithWhereUniqueWithoutTeacherInput[]
    createMany?: ClassTeacherCreateManyTeacherInputEnvelope
    set?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    disconnect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    delete?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    update?: ClassTeacherUpdateWithWhereUniqueWithoutTeacherInput | ClassTeacherUpdateWithWhereUniqueWithoutTeacherInput[]
    updateMany?: ClassTeacherUpdateManyWithWhereWithoutTeacherInput | ClassTeacherUpdateManyWithWhereWithoutTeacherInput[]
    deleteMany?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutTeacherNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutTeacherInput, TeacherSubjectUncheckedCreateWithoutTeacherInput> | TeacherSubjectCreateWithoutTeacherInput[] | TeacherSubjectUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutTeacherInput | TeacherSubjectCreateOrConnectWithoutTeacherInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutTeacherInput | TeacherSubjectUpsertWithWhereUniqueWithoutTeacherInput[]
    createMany?: TeacherSubjectCreateManyTeacherInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutTeacherInput | TeacherSubjectUpdateWithWhereUniqueWithoutTeacherInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutTeacherInput | TeacherSubjectUpdateManyWithWhereWithoutTeacherInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type ClassTeacherUncheckedUpdateManyWithoutTeacherNestedInput = {
    create?: XOR<ClassTeacherCreateWithoutTeacherInput, ClassTeacherUncheckedCreateWithoutTeacherInput> | ClassTeacherCreateWithoutTeacherInput[] | ClassTeacherUncheckedCreateWithoutTeacherInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutTeacherInput | ClassTeacherCreateOrConnectWithoutTeacherInput[]
    upsert?: ClassTeacherUpsertWithWhereUniqueWithoutTeacherInput | ClassTeacherUpsertWithWhereUniqueWithoutTeacherInput[]
    createMany?: ClassTeacherCreateManyTeacherInputEnvelope
    set?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    disconnect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    delete?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    update?: ClassTeacherUpdateWithWhereUniqueWithoutTeacherInput | ClassTeacherUpdateWithWhereUniqueWithoutTeacherInput[]
    updateMany?: ClassTeacherUpdateManyWithWhereWithoutTeacherInput | ClassTeacherUpdateManyWithWhereWithoutTeacherInput[]
    deleteMany?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
  }

  export type TeacherProfileCreateNestedOneWithoutSubjectAssignmentsInput = {
    create?: XOR<TeacherProfileCreateWithoutSubjectAssignmentsInput, TeacherProfileUncheckedCreateWithoutSubjectAssignmentsInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutSubjectAssignmentsInput
    connect?: TeacherProfileWhereUniqueInput
  }

  export type SubjectCreateNestedOneWithoutTeacherAssignmentsInput = {
    create?: XOR<SubjectCreateWithoutTeacherAssignmentsInput, SubjectUncheckedCreateWithoutTeacherAssignmentsInput>
    connectOrCreate?: SubjectCreateOrConnectWithoutTeacherAssignmentsInput
    connect?: SubjectWhereUniqueInput
  }

  export type ClassCreateNestedOneWithoutSubjectAssignmentsInput = {
    create?: XOR<ClassCreateWithoutSubjectAssignmentsInput, ClassUncheckedCreateWithoutSubjectAssignmentsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutSubjectAssignmentsInput
    connect?: ClassWhereUniqueInput
  }

  export type ClassArmCreateNestedOneWithoutSubjectAssignmentsInput = {
    create?: XOR<ClassArmCreateWithoutSubjectAssignmentsInput, ClassArmUncheckedCreateWithoutSubjectAssignmentsInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutSubjectAssignmentsInput
    connect?: ClassArmWhereUniqueInput
  }

  export type TeacherProfileUpdateOneRequiredWithoutSubjectAssignmentsNestedInput = {
    create?: XOR<TeacherProfileCreateWithoutSubjectAssignmentsInput, TeacherProfileUncheckedCreateWithoutSubjectAssignmentsInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutSubjectAssignmentsInput
    upsert?: TeacherProfileUpsertWithoutSubjectAssignmentsInput
    connect?: TeacherProfileWhereUniqueInput
    update?: XOR<XOR<TeacherProfileUpdateToOneWithWhereWithoutSubjectAssignmentsInput, TeacherProfileUpdateWithoutSubjectAssignmentsInput>, TeacherProfileUncheckedUpdateWithoutSubjectAssignmentsInput>
  }

  export type SubjectUpdateOneRequiredWithoutTeacherAssignmentsNestedInput = {
    create?: XOR<SubjectCreateWithoutTeacherAssignmentsInput, SubjectUncheckedCreateWithoutTeacherAssignmentsInput>
    connectOrCreate?: SubjectCreateOrConnectWithoutTeacherAssignmentsInput
    upsert?: SubjectUpsertWithoutTeacherAssignmentsInput
    connect?: SubjectWhereUniqueInput
    update?: XOR<XOR<SubjectUpdateToOneWithWhereWithoutTeacherAssignmentsInput, SubjectUpdateWithoutTeacherAssignmentsInput>, SubjectUncheckedUpdateWithoutTeacherAssignmentsInput>
  }

  export type ClassUpdateOneRequiredWithoutSubjectAssignmentsNestedInput = {
    create?: XOR<ClassCreateWithoutSubjectAssignmentsInput, ClassUncheckedCreateWithoutSubjectAssignmentsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutSubjectAssignmentsInput
    upsert?: ClassUpsertWithoutSubjectAssignmentsInput
    connect?: ClassWhereUniqueInput
    update?: XOR<XOR<ClassUpdateToOneWithWhereWithoutSubjectAssignmentsInput, ClassUpdateWithoutSubjectAssignmentsInput>, ClassUncheckedUpdateWithoutSubjectAssignmentsInput>
  }

  export type ClassArmUpdateOneWithoutSubjectAssignmentsNestedInput = {
    create?: XOR<ClassArmCreateWithoutSubjectAssignmentsInput, ClassArmUncheckedCreateWithoutSubjectAssignmentsInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutSubjectAssignmentsInput
    upsert?: ClassArmUpsertWithoutSubjectAssignmentsInput
    disconnect?: ClassArmWhereInput | boolean
    delete?: ClassArmWhereInput | boolean
    connect?: ClassArmWhereUniqueInput
    update?: XOR<XOR<ClassArmUpdateToOneWithWhereWithoutSubjectAssignmentsInput, ClassArmUpdateWithoutSubjectAssignmentsInput>, ClassArmUncheckedUpdateWithoutSubjectAssignmentsInput>
  }

  export type TeacherProfileCreateNestedOneWithoutClassTeacherRolesInput = {
    create?: XOR<TeacherProfileCreateWithoutClassTeacherRolesInput, TeacherProfileUncheckedCreateWithoutClassTeacherRolesInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutClassTeacherRolesInput
    connect?: TeacherProfileWhereUniqueInput
  }

  export type ClassCreateNestedOneWithoutClassTeachersInput = {
    create?: XOR<ClassCreateWithoutClassTeachersInput, ClassUncheckedCreateWithoutClassTeachersInput>
    connectOrCreate?: ClassCreateOrConnectWithoutClassTeachersInput
    connect?: ClassWhereUniqueInput
  }

  export type ClassArmCreateNestedOneWithoutClassTeachersInput = {
    create?: XOR<ClassArmCreateWithoutClassTeachersInput, ClassArmUncheckedCreateWithoutClassTeachersInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutClassTeachersInput
    connect?: ClassArmWhereUniqueInput
  }

  export type TeacherProfileUpdateOneRequiredWithoutClassTeacherRolesNestedInput = {
    create?: XOR<TeacherProfileCreateWithoutClassTeacherRolesInput, TeacherProfileUncheckedCreateWithoutClassTeacherRolesInput>
    connectOrCreate?: TeacherProfileCreateOrConnectWithoutClassTeacherRolesInput
    upsert?: TeacherProfileUpsertWithoutClassTeacherRolesInput
    connect?: TeacherProfileWhereUniqueInput
    update?: XOR<XOR<TeacherProfileUpdateToOneWithWhereWithoutClassTeacherRolesInput, TeacherProfileUpdateWithoutClassTeacherRolesInput>, TeacherProfileUncheckedUpdateWithoutClassTeacherRolesInput>
  }

  export type ClassUpdateOneRequiredWithoutClassTeachersNestedInput = {
    create?: XOR<ClassCreateWithoutClassTeachersInput, ClassUncheckedCreateWithoutClassTeachersInput>
    connectOrCreate?: ClassCreateOrConnectWithoutClassTeachersInput
    upsert?: ClassUpsertWithoutClassTeachersInput
    connect?: ClassWhereUniqueInput
    update?: XOR<XOR<ClassUpdateToOneWithWhereWithoutClassTeachersInput, ClassUpdateWithoutClassTeachersInput>, ClassUncheckedUpdateWithoutClassTeachersInput>
  }

  export type ClassArmUpdateOneWithoutClassTeachersNestedInput = {
    create?: XOR<ClassArmCreateWithoutClassTeachersInput, ClassArmUncheckedCreateWithoutClassTeachersInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutClassTeachersInput
    upsert?: ClassArmUpsertWithoutClassTeachersInput
    disconnect?: ClassArmWhereInput | boolean
    delete?: ClassArmWhereInput | boolean
    connect?: ClassArmWhereUniqueInput
    update?: XOR<XOR<ClassArmUpdateToOneWithWhereWithoutClassTeachersInput, ClassArmUpdateWithoutClassTeachersInput>, ClassArmUncheckedUpdateWithoutClassTeachersInput>
  }

  export type ScoreCreateNestedManyWithoutStudentInput = {
    create?: XOR<ScoreCreateWithoutStudentInput, ScoreUncheckedCreateWithoutStudentInput> | ScoreCreateWithoutStudentInput[] | ScoreUncheckedCreateWithoutStudentInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutStudentInput | ScoreCreateOrConnectWithoutStudentInput[]
    createMany?: ScoreCreateManyStudentInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type ClassCreateNestedOneWithoutStudentsInput = {
    create?: XOR<ClassCreateWithoutStudentsInput, ClassUncheckedCreateWithoutStudentsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutStudentsInput
    connect?: ClassWhereUniqueInput
  }

  export type ClassArmCreateNestedOneWithoutStudentsInput = {
    create?: XOR<ClassArmCreateWithoutStudentsInput, ClassArmUncheckedCreateWithoutStudentsInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutStudentsInput
    connect?: ClassArmWhereUniqueInput
  }

  export type UserCreateNestedOneWithoutStudentProfileInput = {
    create?: XOR<UserCreateWithoutStudentProfileInput, UserUncheckedCreateWithoutStudentProfileInput>
    connectOrCreate?: UserCreateOrConnectWithoutStudentProfileInput
    connect?: UserWhereUniqueInput
  }

  export type ScoreUncheckedCreateNestedManyWithoutStudentInput = {
    create?: XOR<ScoreCreateWithoutStudentInput, ScoreUncheckedCreateWithoutStudentInput> | ScoreCreateWithoutStudentInput[] | ScoreUncheckedCreateWithoutStudentInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutStudentInput | ScoreCreateOrConnectWithoutStudentInput[]
    createMany?: ScoreCreateManyStudentInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type ScoreUpdateManyWithoutStudentNestedInput = {
    create?: XOR<ScoreCreateWithoutStudentInput, ScoreUncheckedCreateWithoutStudentInput> | ScoreCreateWithoutStudentInput[] | ScoreUncheckedCreateWithoutStudentInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutStudentInput | ScoreCreateOrConnectWithoutStudentInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutStudentInput | ScoreUpsertWithWhereUniqueWithoutStudentInput[]
    createMany?: ScoreCreateManyStudentInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutStudentInput | ScoreUpdateWithWhereUniqueWithoutStudentInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutStudentInput | ScoreUpdateManyWithWhereWithoutStudentInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type ClassUpdateOneRequiredWithoutStudentsNestedInput = {
    create?: XOR<ClassCreateWithoutStudentsInput, ClassUncheckedCreateWithoutStudentsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutStudentsInput
    upsert?: ClassUpsertWithoutStudentsInput
    connect?: ClassWhereUniqueInput
    update?: XOR<XOR<ClassUpdateToOneWithWhereWithoutStudentsInput, ClassUpdateWithoutStudentsInput>, ClassUncheckedUpdateWithoutStudentsInput>
  }

  export type ClassArmUpdateOneWithoutStudentsNestedInput = {
    create?: XOR<ClassArmCreateWithoutStudentsInput, ClassArmUncheckedCreateWithoutStudentsInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutStudentsInput
    upsert?: ClassArmUpsertWithoutStudentsInput
    disconnect?: ClassArmWhereInput | boolean
    delete?: ClassArmWhereInput | boolean
    connect?: ClassArmWhereUniqueInput
    update?: XOR<XOR<ClassArmUpdateToOneWithWhereWithoutStudentsInput, ClassArmUpdateWithoutStudentsInput>, ClassArmUncheckedUpdateWithoutStudentsInput>
  }

  export type UserUpdateOneRequiredWithoutStudentProfileNestedInput = {
    create?: XOR<UserCreateWithoutStudentProfileInput, UserUncheckedCreateWithoutStudentProfileInput>
    connectOrCreate?: UserCreateOrConnectWithoutStudentProfileInput
    upsert?: UserUpsertWithoutStudentProfileInput
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutStudentProfileInput, UserUpdateWithoutStudentProfileInput>, UserUncheckedUpdateWithoutStudentProfileInput>
  }

  export type ScoreUncheckedUpdateManyWithoutStudentNestedInput = {
    create?: XOR<ScoreCreateWithoutStudentInput, ScoreUncheckedCreateWithoutStudentInput> | ScoreCreateWithoutStudentInput[] | ScoreUncheckedCreateWithoutStudentInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutStudentInput | ScoreCreateOrConnectWithoutStudentInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutStudentInput | ScoreUpsertWithWhereUniqueWithoutStudentInput[]
    createMany?: ScoreCreateManyStudentInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutStudentInput | ScoreUpdateWithWhereUniqueWithoutStudentInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutStudentInput | ScoreUpdateManyWithWhereWithoutStudentInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type SchoolCreateNestedOneWithoutSessionsInput = {
    create?: XOR<SchoolCreateWithoutSessionsInput, SchoolUncheckedCreateWithoutSessionsInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutSessionsInput
    connect?: SchoolWhereUniqueInput
  }

  export type AcademicTermCreateNestedManyWithoutSessionInput = {
    create?: XOR<AcademicTermCreateWithoutSessionInput, AcademicTermUncheckedCreateWithoutSessionInput> | AcademicTermCreateWithoutSessionInput[] | AcademicTermUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSessionInput | AcademicTermCreateOrConnectWithoutSessionInput[]
    createMany?: AcademicTermCreateManySessionInputEnvelope
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
  }

  export type ScoreCreateNestedManyWithoutSessionInput = {
    create?: XOR<ScoreCreateWithoutSessionInput, ScoreUncheckedCreateWithoutSessionInput> | ScoreCreateWithoutSessionInput[] | ScoreUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSessionInput | ScoreCreateOrConnectWithoutSessionInput[]
    createMany?: ScoreCreateManySessionInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type AcademicTermUncheckedCreateNestedManyWithoutSessionInput = {
    create?: XOR<AcademicTermCreateWithoutSessionInput, AcademicTermUncheckedCreateWithoutSessionInput> | AcademicTermCreateWithoutSessionInput[] | AcademicTermUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSessionInput | AcademicTermCreateOrConnectWithoutSessionInput[]
    createMany?: AcademicTermCreateManySessionInputEnvelope
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
  }

  export type ScoreUncheckedCreateNestedManyWithoutSessionInput = {
    create?: XOR<ScoreCreateWithoutSessionInput, ScoreUncheckedCreateWithoutSessionInput> | ScoreCreateWithoutSessionInput[] | ScoreUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSessionInput | ScoreCreateOrConnectWithoutSessionInput[]
    createMany?: ScoreCreateManySessionInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type SchoolUpdateOneRequiredWithoutSessionsNestedInput = {
    create?: XOR<SchoolCreateWithoutSessionsInput, SchoolUncheckedCreateWithoutSessionsInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutSessionsInput
    upsert?: SchoolUpsertWithoutSessionsInput
    connect?: SchoolWhereUniqueInput
    update?: XOR<XOR<SchoolUpdateToOneWithWhereWithoutSessionsInput, SchoolUpdateWithoutSessionsInput>, SchoolUncheckedUpdateWithoutSessionsInput>
  }

  export type AcademicTermUpdateManyWithoutSessionNestedInput = {
    create?: XOR<AcademicTermCreateWithoutSessionInput, AcademicTermUncheckedCreateWithoutSessionInput> | AcademicTermCreateWithoutSessionInput[] | AcademicTermUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSessionInput | AcademicTermCreateOrConnectWithoutSessionInput[]
    upsert?: AcademicTermUpsertWithWhereUniqueWithoutSessionInput | AcademicTermUpsertWithWhereUniqueWithoutSessionInput[]
    createMany?: AcademicTermCreateManySessionInputEnvelope
    set?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    disconnect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    delete?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    update?: AcademicTermUpdateWithWhereUniqueWithoutSessionInput | AcademicTermUpdateWithWhereUniqueWithoutSessionInput[]
    updateMany?: AcademicTermUpdateManyWithWhereWithoutSessionInput | AcademicTermUpdateManyWithWhereWithoutSessionInput[]
    deleteMany?: AcademicTermScalarWhereInput | AcademicTermScalarWhereInput[]
  }

  export type ScoreUpdateManyWithoutSessionNestedInput = {
    create?: XOR<ScoreCreateWithoutSessionInput, ScoreUncheckedCreateWithoutSessionInput> | ScoreCreateWithoutSessionInput[] | ScoreUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSessionInput | ScoreCreateOrConnectWithoutSessionInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutSessionInput | ScoreUpsertWithWhereUniqueWithoutSessionInput[]
    createMany?: ScoreCreateManySessionInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutSessionInput | ScoreUpdateWithWhereUniqueWithoutSessionInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutSessionInput | ScoreUpdateManyWithWhereWithoutSessionInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type AcademicTermUncheckedUpdateManyWithoutSessionNestedInput = {
    create?: XOR<AcademicTermCreateWithoutSessionInput, AcademicTermUncheckedCreateWithoutSessionInput> | AcademicTermCreateWithoutSessionInput[] | AcademicTermUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: AcademicTermCreateOrConnectWithoutSessionInput | AcademicTermCreateOrConnectWithoutSessionInput[]
    upsert?: AcademicTermUpsertWithWhereUniqueWithoutSessionInput | AcademicTermUpsertWithWhereUniqueWithoutSessionInput[]
    createMany?: AcademicTermCreateManySessionInputEnvelope
    set?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    disconnect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    delete?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    connect?: AcademicTermWhereUniqueInput | AcademicTermWhereUniqueInput[]
    update?: AcademicTermUpdateWithWhereUniqueWithoutSessionInput | AcademicTermUpdateWithWhereUniqueWithoutSessionInput[]
    updateMany?: AcademicTermUpdateManyWithWhereWithoutSessionInput | AcademicTermUpdateManyWithWhereWithoutSessionInput[]
    deleteMany?: AcademicTermScalarWhereInput | AcademicTermScalarWhereInput[]
  }

  export type ScoreUncheckedUpdateManyWithoutSessionNestedInput = {
    create?: XOR<ScoreCreateWithoutSessionInput, ScoreUncheckedCreateWithoutSessionInput> | ScoreCreateWithoutSessionInput[] | ScoreUncheckedCreateWithoutSessionInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSessionInput | ScoreCreateOrConnectWithoutSessionInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutSessionInput | ScoreUpsertWithWhereUniqueWithoutSessionInput[]
    createMany?: ScoreCreateManySessionInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutSessionInput | ScoreUpdateWithWhereUniqueWithoutSessionInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutSessionInput | ScoreUpdateManyWithWhereWithoutSessionInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type SchoolCreateNestedOneWithoutTermsInput = {
    create?: XOR<SchoolCreateWithoutTermsInput, SchoolUncheckedCreateWithoutTermsInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutTermsInput
    connect?: SchoolWhereUniqueInput
  }

  export type AcademicSessionCreateNestedOneWithoutTermsInput = {
    create?: XOR<AcademicSessionCreateWithoutTermsInput, AcademicSessionUncheckedCreateWithoutTermsInput>
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutTermsInput
    connect?: AcademicSessionWhereUniqueInput
  }

  export type ScoreCreateNestedManyWithoutTermInput = {
    create?: XOR<ScoreCreateWithoutTermInput, ScoreUncheckedCreateWithoutTermInput> | ScoreCreateWithoutTermInput[] | ScoreUncheckedCreateWithoutTermInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutTermInput | ScoreCreateOrConnectWithoutTermInput[]
    createMany?: ScoreCreateManyTermInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type ScoreUncheckedCreateNestedManyWithoutTermInput = {
    create?: XOR<ScoreCreateWithoutTermInput, ScoreUncheckedCreateWithoutTermInput> | ScoreCreateWithoutTermInput[] | ScoreUncheckedCreateWithoutTermInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutTermInput | ScoreCreateOrConnectWithoutTermInput[]
    createMany?: ScoreCreateManyTermInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type SchoolUpdateOneRequiredWithoutTermsNestedInput = {
    create?: XOR<SchoolCreateWithoutTermsInput, SchoolUncheckedCreateWithoutTermsInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutTermsInput
    upsert?: SchoolUpsertWithoutTermsInput
    connect?: SchoolWhereUniqueInput
    update?: XOR<XOR<SchoolUpdateToOneWithWhereWithoutTermsInput, SchoolUpdateWithoutTermsInput>, SchoolUncheckedUpdateWithoutTermsInput>
  }

  export type AcademicSessionUpdateOneRequiredWithoutTermsNestedInput = {
    create?: XOR<AcademicSessionCreateWithoutTermsInput, AcademicSessionUncheckedCreateWithoutTermsInput>
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutTermsInput
    upsert?: AcademicSessionUpsertWithoutTermsInput
    connect?: AcademicSessionWhereUniqueInput
    update?: XOR<XOR<AcademicSessionUpdateToOneWithWhereWithoutTermsInput, AcademicSessionUpdateWithoutTermsInput>, AcademicSessionUncheckedUpdateWithoutTermsInput>
  }

  export type ScoreUpdateManyWithoutTermNestedInput = {
    create?: XOR<ScoreCreateWithoutTermInput, ScoreUncheckedCreateWithoutTermInput> | ScoreCreateWithoutTermInput[] | ScoreUncheckedCreateWithoutTermInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutTermInput | ScoreCreateOrConnectWithoutTermInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutTermInput | ScoreUpsertWithWhereUniqueWithoutTermInput[]
    createMany?: ScoreCreateManyTermInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutTermInput | ScoreUpdateWithWhereUniqueWithoutTermInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutTermInput | ScoreUpdateManyWithWhereWithoutTermInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type ScoreUncheckedUpdateManyWithoutTermNestedInput = {
    create?: XOR<ScoreCreateWithoutTermInput, ScoreUncheckedCreateWithoutTermInput> | ScoreCreateWithoutTermInput[] | ScoreUncheckedCreateWithoutTermInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutTermInput | ScoreCreateOrConnectWithoutTermInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutTermInput | ScoreUpsertWithWhereUniqueWithoutTermInput[]
    createMany?: ScoreCreateManyTermInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutTermInput | ScoreUpdateWithWhereUniqueWithoutTermInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutTermInput | ScoreUpdateManyWithWhereWithoutTermInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type SchoolCreateNestedOneWithoutClassesInput = {
    create?: XOR<SchoolCreateWithoutClassesInput, SchoolUncheckedCreateWithoutClassesInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutClassesInput
    connect?: SchoolWhereUniqueInput
  }

  export type StudentProfileCreateNestedManyWithoutClassInput = {
    create?: XOR<StudentProfileCreateWithoutClassInput, StudentProfileUncheckedCreateWithoutClassInput> | StudentProfileCreateWithoutClassInput[] | StudentProfileUncheckedCreateWithoutClassInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassInput | StudentProfileCreateOrConnectWithoutClassInput[]
    createMany?: StudentProfileCreateManyClassInputEnvelope
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
  }

  export type ClassArmCreateNestedManyWithoutClassInput = {
    create?: XOR<ClassArmCreateWithoutClassInput, ClassArmUncheckedCreateWithoutClassInput> | ClassArmCreateWithoutClassInput[] | ClassArmUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassArmCreateOrConnectWithoutClassInput | ClassArmCreateOrConnectWithoutClassInput[]
    createMany?: ClassArmCreateManyClassInputEnvelope
    connect?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
  }

  export type SubjectCreateNestedManyWithoutClassInput = {
    create?: XOR<SubjectCreateWithoutClassInput, SubjectUncheckedCreateWithoutClassInput> | SubjectCreateWithoutClassInput[] | SubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassInput | SubjectCreateOrConnectWithoutClassInput[]
    createMany?: SubjectCreateManyClassInputEnvelope
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
  }

  export type TeacherSubjectCreateNestedManyWithoutClassInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassInput, TeacherSubjectUncheckedCreateWithoutClassInput> | TeacherSubjectCreateWithoutClassInput[] | TeacherSubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassInput | TeacherSubjectCreateOrConnectWithoutClassInput[]
    createMany?: TeacherSubjectCreateManyClassInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ClassTeacherCreateNestedManyWithoutClassInput = {
    create?: XOR<ClassTeacherCreateWithoutClassInput, ClassTeacherUncheckedCreateWithoutClassInput> | ClassTeacherCreateWithoutClassInput[] | ClassTeacherUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassInput | ClassTeacherCreateOrConnectWithoutClassInput[]
    createMany?: ClassTeacherCreateManyClassInputEnvelope
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
  }

  export type StudentProfileUncheckedCreateNestedManyWithoutClassInput = {
    create?: XOR<StudentProfileCreateWithoutClassInput, StudentProfileUncheckedCreateWithoutClassInput> | StudentProfileCreateWithoutClassInput[] | StudentProfileUncheckedCreateWithoutClassInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassInput | StudentProfileCreateOrConnectWithoutClassInput[]
    createMany?: StudentProfileCreateManyClassInputEnvelope
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
  }

  export type ClassArmUncheckedCreateNestedManyWithoutClassInput = {
    create?: XOR<ClassArmCreateWithoutClassInput, ClassArmUncheckedCreateWithoutClassInput> | ClassArmCreateWithoutClassInput[] | ClassArmUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassArmCreateOrConnectWithoutClassInput | ClassArmCreateOrConnectWithoutClassInput[]
    createMany?: ClassArmCreateManyClassInputEnvelope
    connect?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
  }

  export type SubjectUncheckedCreateNestedManyWithoutClassInput = {
    create?: XOR<SubjectCreateWithoutClassInput, SubjectUncheckedCreateWithoutClassInput> | SubjectCreateWithoutClassInput[] | SubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassInput | SubjectCreateOrConnectWithoutClassInput[]
    createMany?: SubjectCreateManyClassInputEnvelope
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
  }

  export type TeacherSubjectUncheckedCreateNestedManyWithoutClassInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassInput, TeacherSubjectUncheckedCreateWithoutClassInput> | TeacherSubjectCreateWithoutClassInput[] | TeacherSubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassInput | TeacherSubjectCreateOrConnectWithoutClassInput[]
    createMany?: TeacherSubjectCreateManyClassInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ClassTeacherUncheckedCreateNestedManyWithoutClassInput = {
    create?: XOR<ClassTeacherCreateWithoutClassInput, ClassTeacherUncheckedCreateWithoutClassInput> | ClassTeacherCreateWithoutClassInput[] | ClassTeacherUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassInput | ClassTeacherCreateOrConnectWithoutClassInput[]
    createMany?: ClassTeacherCreateManyClassInputEnvelope
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
  }

  export type SchoolUpdateOneRequiredWithoutClassesNestedInput = {
    create?: XOR<SchoolCreateWithoutClassesInput, SchoolUncheckedCreateWithoutClassesInput>
    connectOrCreate?: SchoolCreateOrConnectWithoutClassesInput
    upsert?: SchoolUpsertWithoutClassesInput
    connect?: SchoolWhereUniqueInput
    update?: XOR<XOR<SchoolUpdateToOneWithWhereWithoutClassesInput, SchoolUpdateWithoutClassesInput>, SchoolUncheckedUpdateWithoutClassesInput>
  }

  export type StudentProfileUpdateManyWithoutClassNestedInput = {
    create?: XOR<StudentProfileCreateWithoutClassInput, StudentProfileUncheckedCreateWithoutClassInput> | StudentProfileCreateWithoutClassInput[] | StudentProfileUncheckedCreateWithoutClassInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassInput | StudentProfileCreateOrConnectWithoutClassInput[]
    upsert?: StudentProfileUpsertWithWhereUniqueWithoutClassInput | StudentProfileUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: StudentProfileCreateManyClassInputEnvelope
    set?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    disconnect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    delete?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    update?: StudentProfileUpdateWithWhereUniqueWithoutClassInput | StudentProfileUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: StudentProfileUpdateManyWithWhereWithoutClassInput | StudentProfileUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: StudentProfileScalarWhereInput | StudentProfileScalarWhereInput[]
  }

  export type ClassArmUpdateManyWithoutClassNestedInput = {
    create?: XOR<ClassArmCreateWithoutClassInput, ClassArmUncheckedCreateWithoutClassInput> | ClassArmCreateWithoutClassInput[] | ClassArmUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassArmCreateOrConnectWithoutClassInput | ClassArmCreateOrConnectWithoutClassInput[]
    upsert?: ClassArmUpsertWithWhereUniqueWithoutClassInput | ClassArmUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: ClassArmCreateManyClassInputEnvelope
    set?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    disconnect?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    delete?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    connect?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    update?: ClassArmUpdateWithWhereUniqueWithoutClassInput | ClassArmUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: ClassArmUpdateManyWithWhereWithoutClassInput | ClassArmUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: ClassArmScalarWhereInput | ClassArmScalarWhereInput[]
  }

  export type SubjectUpdateManyWithoutClassNestedInput = {
    create?: XOR<SubjectCreateWithoutClassInput, SubjectUncheckedCreateWithoutClassInput> | SubjectCreateWithoutClassInput[] | SubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassInput | SubjectCreateOrConnectWithoutClassInput[]
    upsert?: SubjectUpsertWithWhereUniqueWithoutClassInput | SubjectUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: SubjectCreateManyClassInputEnvelope
    set?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    disconnect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    delete?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    update?: SubjectUpdateWithWhereUniqueWithoutClassInput | SubjectUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: SubjectUpdateManyWithWhereWithoutClassInput | SubjectUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: SubjectScalarWhereInput | SubjectScalarWhereInput[]
  }

  export type TeacherSubjectUpdateManyWithoutClassNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassInput, TeacherSubjectUncheckedCreateWithoutClassInput> | TeacherSubjectCreateWithoutClassInput[] | TeacherSubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassInput | TeacherSubjectCreateOrConnectWithoutClassInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutClassInput | TeacherSubjectUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: TeacherSubjectCreateManyClassInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutClassInput | TeacherSubjectUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutClassInput | TeacherSubjectUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type ClassTeacherUpdateManyWithoutClassNestedInput = {
    create?: XOR<ClassTeacherCreateWithoutClassInput, ClassTeacherUncheckedCreateWithoutClassInput> | ClassTeacherCreateWithoutClassInput[] | ClassTeacherUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassInput | ClassTeacherCreateOrConnectWithoutClassInput[]
    upsert?: ClassTeacherUpsertWithWhereUniqueWithoutClassInput | ClassTeacherUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: ClassTeacherCreateManyClassInputEnvelope
    set?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    disconnect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    delete?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    update?: ClassTeacherUpdateWithWhereUniqueWithoutClassInput | ClassTeacherUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: ClassTeacherUpdateManyWithWhereWithoutClassInput | ClassTeacherUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
  }

  export type StudentProfileUncheckedUpdateManyWithoutClassNestedInput = {
    create?: XOR<StudentProfileCreateWithoutClassInput, StudentProfileUncheckedCreateWithoutClassInput> | StudentProfileCreateWithoutClassInput[] | StudentProfileUncheckedCreateWithoutClassInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassInput | StudentProfileCreateOrConnectWithoutClassInput[]
    upsert?: StudentProfileUpsertWithWhereUniqueWithoutClassInput | StudentProfileUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: StudentProfileCreateManyClassInputEnvelope
    set?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    disconnect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    delete?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    update?: StudentProfileUpdateWithWhereUniqueWithoutClassInput | StudentProfileUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: StudentProfileUpdateManyWithWhereWithoutClassInput | StudentProfileUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: StudentProfileScalarWhereInput | StudentProfileScalarWhereInput[]
  }

  export type ClassArmUncheckedUpdateManyWithoutClassNestedInput = {
    create?: XOR<ClassArmCreateWithoutClassInput, ClassArmUncheckedCreateWithoutClassInput> | ClassArmCreateWithoutClassInput[] | ClassArmUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassArmCreateOrConnectWithoutClassInput | ClassArmCreateOrConnectWithoutClassInput[]
    upsert?: ClassArmUpsertWithWhereUniqueWithoutClassInput | ClassArmUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: ClassArmCreateManyClassInputEnvelope
    set?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    disconnect?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    delete?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    connect?: ClassArmWhereUniqueInput | ClassArmWhereUniqueInput[]
    update?: ClassArmUpdateWithWhereUniqueWithoutClassInput | ClassArmUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: ClassArmUpdateManyWithWhereWithoutClassInput | ClassArmUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: ClassArmScalarWhereInput | ClassArmScalarWhereInput[]
  }

  export type SubjectUncheckedUpdateManyWithoutClassNestedInput = {
    create?: XOR<SubjectCreateWithoutClassInput, SubjectUncheckedCreateWithoutClassInput> | SubjectCreateWithoutClassInput[] | SubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassInput | SubjectCreateOrConnectWithoutClassInput[]
    upsert?: SubjectUpsertWithWhereUniqueWithoutClassInput | SubjectUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: SubjectCreateManyClassInputEnvelope
    set?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    disconnect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    delete?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    update?: SubjectUpdateWithWhereUniqueWithoutClassInput | SubjectUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: SubjectUpdateManyWithWhereWithoutClassInput | SubjectUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: SubjectScalarWhereInput | SubjectScalarWhereInput[]
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutClassNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassInput, TeacherSubjectUncheckedCreateWithoutClassInput> | TeacherSubjectCreateWithoutClassInput[] | TeacherSubjectUncheckedCreateWithoutClassInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassInput | TeacherSubjectCreateOrConnectWithoutClassInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutClassInput | TeacherSubjectUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: TeacherSubjectCreateManyClassInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutClassInput | TeacherSubjectUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutClassInput | TeacherSubjectUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type ClassTeacherUncheckedUpdateManyWithoutClassNestedInput = {
    create?: XOR<ClassTeacherCreateWithoutClassInput, ClassTeacherUncheckedCreateWithoutClassInput> | ClassTeacherCreateWithoutClassInput[] | ClassTeacherUncheckedCreateWithoutClassInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassInput | ClassTeacherCreateOrConnectWithoutClassInput[]
    upsert?: ClassTeacherUpsertWithWhereUniqueWithoutClassInput | ClassTeacherUpsertWithWhereUniqueWithoutClassInput[]
    createMany?: ClassTeacherCreateManyClassInputEnvelope
    set?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    disconnect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    delete?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    update?: ClassTeacherUpdateWithWhereUniqueWithoutClassInput | ClassTeacherUpdateWithWhereUniqueWithoutClassInput[]
    updateMany?: ClassTeacherUpdateManyWithWhereWithoutClassInput | ClassTeacherUpdateManyWithWhereWithoutClassInput[]
    deleteMany?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
  }

  export type ClassCreateNestedOneWithoutArmsInput = {
    create?: XOR<ClassCreateWithoutArmsInput, ClassUncheckedCreateWithoutArmsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutArmsInput
    connect?: ClassWhereUniqueInput
  }

  export type StudentProfileCreateNestedManyWithoutClassArmInput = {
    create?: XOR<StudentProfileCreateWithoutClassArmInput, StudentProfileUncheckedCreateWithoutClassArmInput> | StudentProfileCreateWithoutClassArmInput[] | StudentProfileUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassArmInput | StudentProfileCreateOrConnectWithoutClassArmInput[]
    createMany?: StudentProfileCreateManyClassArmInputEnvelope
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
  }

  export type SubjectCreateNestedManyWithoutClassArmInput = {
    create?: XOR<SubjectCreateWithoutClassArmInput, SubjectUncheckedCreateWithoutClassArmInput> | SubjectCreateWithoutClassArmInput[] | SubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassArmInput | SubjectCreateOrConnectWithoutClassArmInput[]
    createMany?: SubjectCreateManyClassArmInputEnvelope
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
  }

  export type TeacherSubjectCreateNestedManyWithoutClassArmInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassArmInput, TeacherSubjectUncheckedCreateWithoutClassArmInput> | TeacherSubjectCreateWithoutClassArmInput[] | TeacherSubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassArmInput | TeacherSubjectCreateOrConnectWithoutClassArmInput[]
    createMany?: TeacherSubjectCreateManyClassArmInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ClassTeacherCreateNestedManyWithoutClassArmInput = {
    create?: XOR<ClassTeacherCreateWithoutClassArmInput, ClassTeacherUncheckedCreateWithoutClassArmInput> | ClassTeacherCreateWithoutClassArmInput[] | ClassTeacherUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassArmInput | ClassTeacherCreateOrConnectWithoutClassArmInput[]
    createMany?: ClassTeacherCreateManyClassArmInputEnvelope
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
  }

  export type StudentProfileUncheckedCreateNestedManyWithoutClassArmInput = {
    create?: XOR<StudentProfileCreateWithoutClassArmInput, StudentProfileUncheckedCreateWithoutClassArmInput> | StudentProfileCreateWithoutClassArmInput[] | StudentProfileUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassArmInput | StudentProfileCreateOrConnectWithoutClassArmInput[]
    createMany?: StudentProfileCreateManyClassArmInputEnvelope
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
  }

  export type SubjectUncheckedCreateNestedManyWithoutClassArmInput = {
    create?: XOR<SubjectCreateWithoutClassArmInput, SubjectUncheckedCreateWithoutClassArmInput> | SubjectCreateWithoutClassArmInput[] | SubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassArmInput | SubjectCreateOrConnectWithoutClassArmInput[]
    createMany?: SubjectCreateManyClassArmInputEnvelope
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
  }

  export type TeacherSubjectUncheckedCreateNestedManyWithoutClassArmInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassArmInput, TeacherSubjectUncheckedCreateWithoutClassArmInput> | TeacherSubjectCreateWithoutClassArmInput[] | TeacherSubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassArmInput | TeacherSubjectCreateOrConnectWithoutClassArmInput[]
    createMany?: TeacherSubjectCreateManyClassArmInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ClassTeacherUncheckedCreateNestedManyWithoutClassArmInput = {
    create?: XOR<ClassTeacherCreateWithoutClassArmInput, ClassTeacherUncheckedCreateWithoutClassArmInput> | ClassTeacherCreateWithoutClassArmInput[] | ClassTeacherUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassArmInput | ClassTeacherCreateOrConnectWithoutClassArmInput[]
    createMany?: ClassTeacherCreateManyClassArmInputEnvelope
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
  }

  export type ClassUpdateOneRequiredWithoutArmsNestedInput = {
    create?: XOR<ClassCreateWithoutArmsInput, ClassUncheckedCreateWithoutArmsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutArmsInput
    upsert?: ClassUpsertWithoutArmsInput
    connect?: ClassWhereUniqueInput
    update?: XOR<XOR<ClassUpdateToOneWithWhereWithoutArmsInput, ClassUpdateWithoutArmsInput>, ClassUncheckedUpdateWithoutArmsInput>
  }

  export type StudentProfileUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<StudentProfileCreateWithoutClassArmInput, StudentProfileUncheckedCreateWithoutClassArmInput> | StudentProfileCreateWithoutClassArmInput[] | StudentProfileUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassArmInput | StudentProfileCreateOrConnectWithoutClassArmInput[]
    upsert?: StudentProfileUpsertWithWhereUniqueWithoutClassArmInput | StudentProfileUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: StudentProfileCreateManyClassArmInputEnvelope
    set?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    disconnect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    delete?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    update?: StudentProfileUpdateWithWhereUniqueWithoutClassArmInput | StudentProfileUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: StudentProfileUpdateManyWithWhereWithoutClassArmInput | StudentProfileUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: StudentProfileScalarWhereInput | StudentProfileScalarWhereInput[]
  }

  export type SubjectUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<SubjectCreateWithoutClassArmInput, SubjectUncheckedCreateWithoutClassArmInput> | SubjectCreateWithoutClassArmInput[] | SubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassArmInput | SubjectCreateOrConnectWithoutClassArmInput[]
    upsert?: SubjectUpsertWithWhereUniqueWithoutClassArmInput | SubjectUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: SubjectCreateManyClassArmInputEnvelope
    set?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    disconnect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    delete?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    update?: SubjectUpdateWithWhereUniqueWithoutClassArmInput | SubjectUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: SubjectUpdateManyWithWhereWithoutClassArmInput | SubjectUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: SubjectScalarWhereInput | SubjectScalarWhereInput[]
  }

  export type TeacherSubjectUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassArmInput, TeacherSubjectUncheckedCreateWithoutClassArmInput> | TeacherSubjectCreateWithoutClassArmInput[] | TeacherSubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassArmInput | TeacherSubjectCreateOrConnectWithoutClassArmInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutClassArmInput | TeacherSubjectUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: TeacherSubjectCreateManyClassArmInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutClassArmInput | TeacherSubjectUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutClassArmInput | TeacherSubjectUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type ClassTeacherUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<ClassTeacherCreateWithoutClassArmInput, ClassTeacherUncheckedCreateWithoutClassArmInput> | ClassTeacherCreateWithoutClassArmInput[] | ClassTeacherUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassArmInput | ClassTeacherCreateOrConnectWithoutClassArmInput[]
    upsert?: ClassTeacherUpsertWithWhereUniqueWithoutClassArmInput | ClassTeacherUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: ClassTeacherCreateManyClassArmInputEnvelope
    set?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    disconnect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    delete?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    update?: ClassTeacherUpdateWithWhereUniqueWithoutClassArmInput | ClassTeacherUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: ClassTeacherUpdateManyWithWhereWithoutClassArmInput | ClassTeacherUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
  }

  export type StudentProfileUncheckedUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<StudentProfileCreateWithoutClassArmInput, StudentProfileUncheckedCreateWithoutClassArmInput> | StudentProfileCreateWithoutClassArmInput[] | StudentProfileUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: StudentProfileCreateOrConnectWithoutClassArmInput | StudentProfileCreateOrConnectWithoutClassArmInput[]
    upsert?: StudentProfileUpsertWithWhereUniqueWithoutClassArmInput | StudentProfileUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: StudentProfileCreateManyClassArmInputEnvelope
    set?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    disconnect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    delete?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    connect?: StudentProfileWhereUniqueInput | StudentProfileWhereUniqueInput[]
    update?: StudentProfileUpdateWithWhereUniqueWithoutClassArmInput | StudentProfileUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: StudentProfileUpdateManyWithWhereWithoutClassArmInput | StudentProfileUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: StudentProfileScalarWhereInput | StudentProfileScalarWhereInput[]
  }

  export type SubjectUncheckedUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<SubjectCreateWithoutClassArmInput, SubjectUncheckedCreateWithoutClassArmInput> | SubjectCreateWithoutClassArmInput[] | SubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: SubjectCreateOrConnectWithoutClassArmInput | SubjectCreateOrConnectWithoutClassArmInput[]
    upsert?: SubjectUpsertWithWhereUniqueWithoutClassArmInput | SubjectUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: SubjectCreateManyClassArmInputEnvelope
    set?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    disconnect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    delete?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    connect?: SubjectWhereUniqueInput | SubjectWhereUniqueInput[]
    update?: SubjectUpdateWithWhereUniqueWithoutClassArmInput | SubjectUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: SubjectUpdateManyWithWhereWithoutClassArmInput | SubjectUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: SubjectScalarWhereInput | SubjectScalarWhereInput[]
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutClassArmInput, TeacherSubjectUncheckedCreateWithoutClassArmInput> | TeacherSubjectCreateWithoutClassArmInput[] | TeacherSubjectUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutClassArmInput | TeacherSubjectCreateOrConnectWithoutClassArmInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutClassArmInput | TeacherSubjectUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: TeacherSubjectCreateManyClassArmInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutClassArmInput | TeacherSubjectUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutClassArmInput | TeacherSubjectUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type ClassTeacherUncheckedUpdateManyWithoutClassArmNestedInput = {
    create?: XOR<ClassTeacherCreateWithoutClassArmInput, ClassTeacherUncheckedCreateWithoutClassArmInput> | ClassTeacherCreateWithoutClassArmInput[] | ClassTeacherUncheckedCreateWithoutClassArmInput[]
    connectOrCreate?: ClassTeacherCreateOrConnectWithoutClassArmInput | ClassTeacherCreateOrConnectWithoutClassArmInput[]
    upsert?: ClassTeacherUpsertWithWhereUniqueWithoutClassArmInput | ClassTeacherUpsertWithWhereUniqueWithoutClassArmInput[]
    createMany?: ClassTeacherCreateManyClassArmInputEnvelope
    set?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    disconnect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    delete?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    connect?: ClassTeacherWhereUniqueInput | ClassTeacherWhereUniqueInput[]
    update?: ClassTeacherUpdateWithWhereUniqueWithoutClassArmInput | ClassTeacherUpdateWithWhereUniqueWithoutClassArmInput[]
    updateMany?: ClassTeacherUpdateManyWithWhereWithoutClassArmInput | ClassTeacherUpdateManyWithWhereWithoutClassArmInput[]
    deleteMany?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
  }

  export type ScoreCreateNestedManyWithoutSubjectInput = {
    create?: XOR<ScoreCreateWithoutSubjectInput, ScoreUncheckedCreateWithoutSubjectInput> | ScoreCreateWithoutSubjectInput[] | ScoreUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSubjectInput | ScoreCreateOrConnectWithoutSubjectInput[]
    createMany?: ScoreCreateManySubjectInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type TeacherSubjectCreateNestedManyWithoutSubjectInput = {
    create?: XOR<TeacherSubjectCreateWithoutSubjectInput, TeacherSubjectUncheckedCreateWithoutSubjectInput> | TeacherSubjectCreateWithoutSubjectInput[] | TeacherSubjectUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutSubjectInput | TeacherSubjectCreateOrConnectWithoutSubjectInput[]
    createMany?: TeacherSubjectCreateManySubjectInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ClassCreateNestedOneWithoutSubjectsInput = {
    create?: XOR<ClassCreateWithoutSubjectsInput, ClassUncheckedCreateWithoutSubjectsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutSubjectsInput
    connect?: ClassWhereUniqueInput
  }

  export type ClassArmCreateNestedOneWithoutSubjectsInput = {
    create?: XOR<ClassArmCreateWithoutSubjectsInput, ClassArmUncheckedCreateWithoutSubjectsInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutSubjectsInput
    connect?: ClassArmWhereUniqueInput
  }

  export type ScoreUncheckedCreateNestedManyWithoutSubjectInput = {
    create?: XOR<ScoreCreateWithoutSubjectInput, ScoreUncheckedCreateWithoutSubjectInput> | ScoreCreateWithoutSubjectInput[] | ScoreUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSubjectInput | ScoreCreateOrConnectWithoutSubjectInput[]
    createMany?: ScoreCreateManySubjectInputEnvelope
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
  }

  export type TeacherSubjectUncheckedCreateNestedManyWithoutSubjectInput = {
    create?: XOR<TeacherSubjectCreateWithoutSubjectInput, TeacherSubjectUncheckedCreateWithoutSubjectInput> | TeacherSubjectCreateWithoutSubjectInput[] | TeacherSubjectUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutSubjectInput | TeacherSubjectCreateOrConnectWithoutSubjectInput[]
    createMany?: TeacherSubjectCreateManySubjectInputEnvelope
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
  }

  export type ScoreUpdateManyWithoutSubjectNestedInput = {
    create?: XOR<ScoreCreateWithoutSubjectInput, ScoreUncheckedCreateWithoutSubjectInput> | ScoreCreateWithoutSubjectInput[] | ScoreUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSubjectInput | ScoreCreateOrConnectWithoutSubjectInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutSubjectInput | ScoreUpsertWithWhereUniqueWithoutSubjectInput[]
    createMany?: ScoreCreateManySubjectInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutSubjectInput | ScoreUpdateWithWhereUniqueWithoutSubjectInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutSubjectInput | ScoreUpdateManyWithWhereWithoutSubjectInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type TeacherSubjectUpdateManyWithoutSubjectNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutSubjectInput, TeacherSubjectUncheckedCreateWithoutSubjectInput> | TeacherSubjectCreateWithoutSubjectInput[] | TeacherSubjectUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutSubjectInput | TeacherSubjectCreateOrConnectWithoutSubjectInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutSubjectInput | TeacherSubjectUpsertWithWhereUniqueWithoutSubjectInput[]
    createMany?: TeacherSubjectCreateManySubjectInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutSubjectInput | TeacherSubjectUpdateWithWhereUniqueWithoutSubjectInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutSubjectInput | TeacherSubjectUpdateManyWithWhereWithoutSubjectInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type ClassUpdateOneRequiredWithoutSubjectsNestedInput = {
    create?: XOR<ClassCreateWithoutSubjectsInput, ClassUncheckedCreateWithoutSubjectsInput>
    connectOrCreate?: ClassCreateOrConnectWithoutSubjectsInput
    upsert?: ClassUpsertWithoutSubjectsInput
    connect?: ClassWhereUniqueInput
    update?: XOR<XOR<ClassUpdateToOneWithWhereWithoutSubjectsInput, ClassUpdateWithoutSubjectsInput>, ClassUncheckedUpdateWithoutSubjectsInput>
  }

  export type ClassArmUpdateOneWithoutSubjectsNestedInput = {
    create?: XOR<ClassArmCreateWithoutSubjectsInput, ClassArmUncheckedCreateWithoutSubjectsInput>
    connectOrCreate?: ClassArmCreateOrConnectWithoutSubjectsInput
    upsert?: ClassArmUpsertWithoutSubjectsInput
    disconnect?: ClassArmWhereInput | boolean
    delete?: ClassArmWhereInput | boolean
    connect?: ClassArmWhereUniqueInput
    update?: XOR<XOR<ClassArmUpdateToOneWithWhereWithoutSubjectsInput, ClassArmUpdateWithoutSubjectsInput>, ClassArmUncheckedUpdateWithoutSubjectsInput>
  }

  export type ScoreUncheckedUpdateManyWithoutSubjectNestedInput = {
    create?: XOR<ScoreCreateWithoutSubjectInput, ScoreUncheckedCreateWithoutSubjectInput> | ScoreCreateWithoutSubjectInput[] | ScoreUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: ScoreCreateOrConnectWithoutSubjectInput | ScoreCreateOrConnectWithoutSubjectInput[]
    upsert?: ScoreUpsertWithWhereUniqueWithoutSubjectInput | ScoreUpsertWithWhereUniqueWithoutSubjectInput[]
    createMany?: ScoreCreateManySubjectInputEnvelope
    set?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    disconnect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    delete?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    connect?: ScoreWhereUniqueInput | ScoreWhereUniqueInput[]
    update?: ScoreUpdateWithWhereUniqueWithoutSubjectInput | ScoreUpdateWithWhereUniqueWithoutSubjectInput[]
    updateMany?: ScoreUpdateManyWithWhereWithoutSubjectInput | ScoreUpdateManyWithWhereWithoutSubjectInput[]
    deleteMany?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutSubjectNestedInput = {
    create?: XOR<TeacherSubjectCreateWithoutSubjectInput, TeacherSubjectUncheckedCreateWithoutSubjectInput> | TeacherSubjectCreateWithoutSubjectInput[] | TeacherSubjectUncheckedCreateWithoutSubjectInput[]
    connectOrCreate?: TeacherSubjectCreateOrConnectWithoutSubjectInput | TeacherSubjectCreateOrConnectWithoutSubjectInput[]
    upsert?: TeacherSubjectUpsertWithWhereUniqueWithoutSubjectInput | TeacherSubjectUpsertWithWhereUniqueWithoutSubjectInput[]
    createMany?: TeacherSubjectCreateManySubjectInputEnvelope
    set?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    disconnect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    delete?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    connect?: TeacherSubjectWhereUniqueInput | TeacherSubjectWhereUniqueInput[]
    update?: TeacherSubjectUpdateWithWhereUniqueWithoutSubjectInput | TeacherSubjectUpdateWithWhereUniqueWithoutSubjectInput[]
    updateMany?: TeacherSubjectUpdateManyWithWhereWithoutSubjectInput | TeacherSubjectUpdateManyWithWhereWithoutSubjectInput[]
    deleteMany?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
  }

  export type AcademicSessionCreateNestedOneWithoutScoresInput = {
    create?: XOR<AcademicSessionCreateWithoutScoresInput, AcademicSessionUncheckedCreateWithoutScoresInput>
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutScoresInput
    connect?: AcademicSessionWhereUniqueInput
  }

  export type StudentProfileCreateNestedOneWithoutScoresInput = {
    create?: XOR<StudentProfileCreateWithoutScoresInput, StudentProfileUncheckedCreateWithoutScoresInput>
    connectOrCreate?: StudentProfileCreateOrConnectWithoutScoresInput
    connect?: StudentProfileWhereUniqueInput
  }

  export type SubjectCreateNestedOneWithoutScoresInput = {
    create?: XOR<SubjectCreateWithoutScoresInput, SubjectUncheckedCreateWithoutScoresInput>
    connectOrCreate?: SubjectCreateOrConnectWithoutScoresInput
    connect?: SubjectWhereUniqueInput
  }

  export type AcademicTermCreateNestedOneWithoutScoresInput = {
    create?: XOR<AcademicTermCreateWithoutScoresInput, AcademicTermUncheckedCreateWithoutScoresInput>
    connectOrCreate?: AcademicTermCreateOrConnectWithoutScoresInput
    connect?: AcademicTermWhereUniqueInput
  }

  export type NullableFloatFieldUpdateOperationsInput = {
    set?: number | null
    increment?: number
    decrement?: number
    multiply?: number
    divide?: number
  }

  export type AcademicSessionUpdateOneRequiredWithoutScoresNestedInput = {
    create?: XOR<AcademicSessionCreateWithoutScoresInput, AcademicSessionUncheckedCreateWithoutScoresInput>
    connectOrCreate?: AcademicSessionCreateOrConnectWithoutScoresInput
    upsert?: AcademicSessionUpsertWithoutScoresInput
    connect?: AcademicSessionWhereUniqueInput
    update?: XOR<XOR<AcademicSessionUpdateToOneWithWhereWithoutScoresInput, AcademicSessionUpdateWithoutScoresInput>, AcademicSessionUncheckedUpdateWithoutScoresInput>
  }

  export type StudentProfileUpdateOneRequiredWithoutScoresNestedInput = {
    create?: XOR<StudentProfileCreateWithoutScoresInput, StudentProfileUncheckedCreateWithoutScoresInput>
    connectOrCreate?: StudentProfileCreateOrConnectWithoutScoresInput
    upsert?: StudentProfileUpsertWithoutScoresInput
    connect?: StudentProfileWhereUniqueInput
    update?: XOR<XOR<StudentProfileUpdateToOneWithWhereWithoutScoresInput, StudentProfileUpdateWithoutScoresInput>, StudentProfileUncheckedUpdateWithoutScoresInput>
  }

  export type SubjectUpdateOneRequiredWithoutScoresNestedInput = {
    create?: XOR<SubjectCreateWithoutScoresInput, SubjectUncheckedCreateWithoutScoresInput>
    connectOrCreate?: SubjectCreateOrConnectWithoutScoresInput
    upsert?: SubjectUpsertWithoutScoresInput
    connect?: SubjectWhereUniqueInput
    update?: XOR<XOR<SubjectUpdateToOneWithWhereWithoutScoresInput, SubjectUpdateWithoutScoresInput>, SubjectUncheckedUpdateWithoutScoresInput>
  }

  export type AcademicTermUpdateOneRequiredWithoutScoresNestedInput = {
    create?: XOR<AcademicTermCreateWithoutScoresInput, AcademicTermUncheckedCreateWithoutScoresInput>
    connectOrCreate?: AcademicTermCreateOrConnectWithoutScoresInput
    upsert?: AcademicTermUpsertWithoutScoresInput
    connect?: AcademicTermWhereUniqueInput
    update?: XOR<XOR<AcademicTermUpdateToOneWithWhereWithoutScoresInput, AcademicTermUpdateWithoutScoresInput>, AcademicTermUncheckedUpdateWithoutScoresInput>
  }

  export type NestedStringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type NestedStringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type NestedDateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type NestedStringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type NestedIntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type NestedStringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type NestedIntNullableFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableFilter<$PrismaModel> | number | null
  }

  export type NestedDateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type NestedEnumRoleFilter<$PrismaModel = never> = {
    equals?: $Enums.Role | EnumRoleFieldRefInput<$PrismaModel>
    in?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumRoleFilter<$PrismaModel> | $Enums.Role
  }

  export type NestedBoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }

  export type NestedEnumRoleWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.Role | EnumRoleFieldRefInput<$PrismaModel>
    in?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.Role[] | ListEnumRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumRoleWithAggregatesFilter<$PrismaModel> | $Enums.Role
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumRoleFilter<$PrismaModel>
    _max?: NestedEnumRoleFilter<$PrismaModel>
  }

  export type NestedBoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }

  export type NestedFloatNullableFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableFilter<$PrismaModel> | number | null
  }

  export type NestedFloatNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedFloatNullableFilter<$PrismaModel>
    _min?: NestedFloatNullableFilter<$PrismaModel>
    _max?: NestedFloatNullableFilter<$PrismaModel>
  }

  export type AcademicSessionCreateWithoutSchoolInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    terms?: AcademicTermCreateNestedManyWithoutSessionInput
    scores?: ScoreCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionUncheckedCreateWithoutSchoolInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    terms?: AcademicTermUncheckedCreateNestedManyWithoutSessionInput
    scores?: ScoreUncheckedCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionCreateOrConnectWithoutSchoolInput = {
    where: AcademicSessionWhereUniqueInput
    create: XOR<AcademicSessionCreateWithoutSchoolInput, AcademicSessionUncheckedCreateWithoutSchoolInput>
  }

  export type AcademicSessionCreateManySchoolInputEnvelope = {
    data: AcademicSessionCreateManySchoolInput | AcademicSessionCreateManySchoolInput[]
    skipDuplicates?: boolean
  }

  export type AcademicTermCreateWithoutSchoolInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    session: AcademicSessionCreateNestedOneWithoutTermsInput
    scores?: ScoreCreateNestedManyWithoutTermInput
  }

  export type AcademicTermUncheckedCreateWithoutSchoolInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    sessionId: string
    createdAt?: Date | string
    updatedAt?: Date | string
    scores?: ScoreUncheckedCreateNestedManyWithoutTermInput
  }

  export type AcademicTermCreateOrConnectWithoutSchoolInput = {
    where: AcademicTermWhereUniqueInput
    create: XOR<AcademicTermCreateWithoutSchoolInput, AcademicTermUncheckedCreateWithoutSchoolInput>
  }

  export type AcademicTermCreateManySchoolInputEnvelope = {
    data: AcademicTermCreateManySchoolInput | AcademicTermCreateManySchoolInput[]
    skipDuplicates?: boolean
  }

  export type ClassCreateWithoutSchoolInput = {
    id?: string
    name: string
    status?: string
    students?: StudentProfileCreateNestedManyWithoutClassInput
    arms?: ClassArmCreateNestedManyWithoutClassInput
    subjects?: SubjectCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassInput
  }

  export type ClassUncheckedCreateWithoutSchoolInput = {
    id?: string
    name: string
    status?: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassInput
    arms?: ClassArmUncheckedCreateNestedManyWithoutClassInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassInput
  }

  export type ClassCreateOrConnectWithoutSchoolInput = {
    where: ClassWhereUniqueInput
    create: XOR<ClassCreateWithoutSchoolInput, ClassUncheckedCreateWithoutSchoolInput>
  }

  export type ClassCreateManySchoolInputEnvelope = {
    data: ClassCreateManySchoolInput | ClassCreateManySchoolInput[]
    skipDuplicates?: boolean
  }

  export type UserCreateWithoutSchoolInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    studentProfile?: StudentProfileCreateNestedOneWithoutUserInput
    teacherProfile?: TeacherProfileCreateNestedOneWithoutUserInput
  }

  export type UserUncheckedCreateWithoutSchoolInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    studentProfile?: StudentProfileUncheckedCreateNestedOneWithoutUserInput
    teacherProfile?: TeacherProfileUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutSchoolInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutSchoolInput, UserUncheckedCreateWithoutSchoolInput>
  }

  export type UserCreateManySchoolInputEnvelope = {
    data: UserCreateManySchoolInput | UserCreateManySchoolInput[]
    skipDuplicates?: boolean
  }

  export type AcademicSessionUpsertWithWhereUniqueWithoutSchoolInput = {
    where: AcademicSessionWhereUniqueInput
    update: XOR<AcademicSessionUpdateWithoutSchoolInput, AcademicSessionUncheckedUpdateWithoutSchoolInput>
    create: XOR<AcademicSessionCreateWithoutSchoolInput, AcademicSessionUncheckedCreateWithoutSchoolInput>
  }

  export type AcademicSessionUpdateWithWhereUniqueWithoutSchoolInput = {
    where: AcademicSessionWhereUniqueInput
    data: XOR<AcademicSessionUpdateWithoutSchoolInput, AcademicSessionUncheckedUpdateWithoutSchoolInput>
  }

  export type AcademicSessionUpdateManyWithWhereWithoutSchoolInput = {
    where: AcademicSessionScalarWhereInput
    data: XOR<AcademicSessionUpdateManyMutationInput, AcademicSessionUncheckedUpdateManyWithoutSchoolInput>
  }

  export type AcademicSessionScalarWhereInput = {
    AND?: AcademicSessionScalarWhereInput | AcademicSessionScalarWhereInput[]
    OR?: AcademicSessionScalarWhereInput[]
    NOT?: AcademicSessionScalarWhereInput | AcademicSessionScalarWhereInput[]
    id?: StringFilter<"AcademicSession"> | string
    name?: StringFilter<"AcademicSession"> | string
    startDate?: DateTimeFilter<"AcademicSession"> | Date | string
    endDate?: DateTimeFilter<"AcademicSession"> | Date | string
    isActive?: BoolFilter<"AcademicSession"> | boolean
    schoolId?: StringFilter<"AcademicSession"> | string
    createdAt?: DateTimeFilter<"AcademicSession"> | Date | string
    updatedAt?: DateTimeFilter<"AcademicSession"> | Date | string
  }

  export type AcademicTermUpsertWithWhereUniqueWithoutSchoolInput = {
    where: AcademicTermWhereUniqueInput
    update: XOR<AcademicTermUpdateWithoutSchoolInput, AcademicTermUncheckedUpdateWithoutSchoolInput>
    create: XOR<AcademicTermCreateWithoutSchoolInput, AcademicTermUncheckedCreateWithoutSchoolInput>
  }

  export type AcademicTermUpdateWithWhereUniqueWithoutSchoolInput = {
    where: AcademicTermWhereUniqueInput
    data: XOR<AcademicTermUpdateWithoutSchoolInput, AcademicTermUncheckedUpdateWithoutSchoolInput>
  }

  export type AcademicTermUpdateManyWithWhereWithoutSchoolInput = {
    where: AcademicTermScalarWhereInput
    data: XOR<AcademicTermUpdateManyMutationInput, AcademicTermUncheckedUpdateManyWithoutSchoolInput>
  }

  export type AcademicTermScalarWhereInput = {
    AND?: AcademicTermScalarWhereInput | AcademicTermScalarWhereInput[]
    OR?: AcademicTermScalarWhereInput[]
    NOT?: AcademicTermScalarWhereInput | AcademicTermScalarWhereInput[]
    id?: StringFilter<"AcademicTerm"> | string
    name?: StringFilter<"AcademicTerm"> | string
    startDate?: DateTimeFilter<"AcademicTerm"> | Date | string
    endDate?: DateTimeFilter<"AcademicTerm"> | Date | string
    isActive?: BoolFilter<"AcademicTerm"> | boolean
    schoolId?: StringFilter<"AcademicTerm"> | string
    sessionId?: StringFilter<"AcademicTerm"> | string
    createdAt?: DateTimeFilter<"AcademicTerm"> | Date | string
    updatedAt?: DateTimeFilter<"AcademicTerm"> | Date | string
  }

  export type ClassUpsertWithWhereUniqueWithoutSchoolInput = {
    where: ClassWhereUniqueInput
    update: XOR<ClassUpdateWithoutSchoolInput, ClassUncheckedUpdateWithoutSchoolInput>
    create: XOR<ClassCreateWithoutSchoolInput, ClassUncheckedCreateWithoutSchoolInput>
  }

  export type ClassUpdateWithWhereUniqueWithoutSchoolInput = {
    where: ClassWhereUniqueInput
    data: XOR<ClassUpdateWithoutSchoolInput, ClassUncheckedUpdateWithoutSchoolInput>
  }

  export type ClassUpdateManyWithWhereWithoutSchoolInput = {
    where: ClassScalarWhereInput
    data: XOR<ClassUpdateManyMutationInput, ClassUncheckedUpdateManyWithoutSchoolInput>
  }

  export type ClassScalarWhereInput = {
    AND?: ClassScalarWhereInput | ClassScalarWhereInput[]
    OR?: ClassScalarWhereInput[]
    NOT?: ClassScalarWhereInput | ClassScalarWhereInput[]
    id?: StringFilter<"Class"> | string
    name?: StringFilter<"Class"> | string
    schoolId?: StringFilter<"Class"> | string
    status?: StringFilter<"Class"> | string
  }

  export type UserUpsertWithWhereUniqueWithoutSchoolInput = {
    where: UserWhereUniqueInput
    update: XOR<UserUpdateWithoutSchoolInput, UserUncheckedUpdateWithoutSchoolInput>
    create: XOR<UserCreateWithoutSchoolInput, UserUncheckedCreateWithoutSchoolInput>
  }

  export type UserUpdateWithWhereUniqueWithoutSchoolInput = {
    where: UserWhereUniqueInput
    data: XOR<UserUpdateWithoutSchoolInput, UserUncheckedUpdateWithoutSchoolInput>
  }

  export type UserUpdateManyWithWhereWithoutSchoolInput = {
    where: UserScalarWhereInput
    data: XOR<UserUpdateManyMutationInput, UserUncheckedUpdateManyWithoutSchoolInput>
  }

  export type UserScalarWhereInput = {
    AND?: UserScalarWhereInput | UserScalarWhereInput[]
    OR?: UserScalarWhereInput[]
    NOT?: UserScalarWhereInput | UserScalarWhereInput[]
    id?: StringFilter<"User"> | string
    name?: StringFilter<"User"> | string
    email?: StringFilter<"User"> | string
    hashedPassword?: StringFilter<"User"> | string
    role?: EnumRoleFilter<"User"> | $Enums.Role
    schoolId?: StringNullableFilter<"User"> | string | null
    mustChangePassword?: BoolFilter<"User"> | boolean
    createdAt?: DateTimeFilter<"User"> | Date | string
    updatedAt?: DateTimeFilter<"User"> | Date | string
  }

  export type StudentProfileCreateWithoutUserInput = {
    id?: string
    admissionNumber: string
    status?: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreCreateNestedManyWithoutStudentInput
    class: ClassCreateNestedOneWithoutStudentsInput
    classArm?: ClassArmCreateNestedOneWithoutStudentsInput
  }

  export type StudentProfileUncheckedCreateWithoutUserInput = {
    id?: string
    admissionNumber: string
    status?: string
    classId: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    classArmId?: string | null
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreUncheckedCreateNestedManyWithoutStudentInput
  }

  export type StudentProfileCreateOrConnectWithoutUserInput = {
    where: StudentProfileWhereUniqueInput
    create: XOR<StudentProfileCreateWithoutUserInput, StudentProfileUncheckedCreateWithoutUserInput>
  }

  export type TeacherProfileCreateWithoutUserInput = {
    id?: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutTeacherInput
    classTeacherRoles?: ClassTeacherCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileUncheckedCreateWithoutUserInput = {
    id?: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutTeacherInput
    classTeacherRoles?: ClassTeacherUncheckedCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileCreateOrConnectWithoutUserInput = {
    where: TeacherProfileWhereUniqueInput
    create: XOR<TeacherProfileCreateWithoutUserInput, TeacherProfileUncheckedCreateWithoutUserInput>
  }

  export type SchoolCreateWithoutUsersInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionCreateNestedManyWithoutSchoolInput
    terms?: AcademicTermCreateNestedManyWithoutSchoolInput
    classes?: ClassCreateNestedManyWithoutSchoolInput
  }

  export type SchoolUncheckedCreateWithoutUsersInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionUncheckedCreateNestedManyWithoutSchoolInput
    terms?: AcademicTermUncheckedCreateNestedManyWithoutSchoolInput
    classes?: ClassUncheckedCreateNestedManyWithoutSchoolInput
  }

  export type SchoolCreateOrConnectWithoutUsersInput = {
    where: SchoolWhereUniqueInput
    create: XOR<SchoolCreateWithoutUsersInput, SchoolUncheckedCreateWithoutUsersInput>
  }

  export type StudentProfileUpsertWithoutUserInput = {
    update: XOR<StudentProfileUpdateWithoutUserInput, StudentProfileUncheckedUpdateWithoutUserInput>
    create: XOR<StudentProfileCreateWithoutUserInput, StudentProfileUncheckedCreateWithoutUserInput>
    where?: StudentProfileWhereInput
  }

  export type StudentProfileUpdateToOneWithWhereWithoutUserInput = {
    where?: StudentProfileWhereInput
    data: XOR<StudentProfileUpdateWithoutUserInput, StudentProfileUncheckedUpdateWithoutUserInput>
  }

  export type StudentProfileUpdateWithoutUserInput = {
    id?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUpdateManyWithoutStudentNestedInput
    class?: ClassUpdateOneRequiredWithoutStudentsNestedInput
    classArm?: ClassArmUpdateOneWithoutStudentsNestedInput
  }

  export type StudentProfileUncheckedUpdateWithoutUserInput = {
    id?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUncheckedUpdateManyWithoutStudentNestedInput
  }

  export type TeacherProfileUpsertWithoutUserInput = {
    update: XOR<TeacherProfileUpdateWithoutUserInput, TeacherProfileUncheckedUpdateWithoutUserInput>
    create: XOR<TeacherProfileCreateWithoutUserInput, TeacherProfileUncheckedCreateWithoutUserInput>
    where?: TeacherProfileWhereInput
  }

  export type TeacherProfileUpdateToOneWithWhereWithoutUserInput = {
    where?: TeacherProfileWhereInput
    data: XOR<TeacherProfileUpdateWithoutUserInput, TeacherProfileUncheckedUpdateWithoutUserInput>
  }

  export type TeacherProfileUpdateWithoutUserInput = {
    id?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    subjectAssignments?: TeacherSubjectUpdateManyWithoutTeacherNestedInput
    classTeacherRoles?: ClassTeacherUpdateManyWithoutTeacherNestedInput
  }

  export type TeacherProfileUncheckedUpdateWithoutUserInput = {
    id?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutTeacherNestedInput
    classTeacherRoles?: ClassTeacherUncheckedUpdateManyWithoutTeacherNestedInput
  }

  export type SchoolUpsertWithoutUsersInput = {
    update: XOR<SchoolUpdateWithoutUsersInput, SchoolUncheckedUpdateWithoutUsersInput>
    create: XOR<SchoolCreateWithoutUsersInput, SchoolUncheckedCreateWithoutUsersInput>
    where?: SchoolWhereInput
  }

  export type SchoolUpdateToOneWithWhereWithoutUsersInput = {
    where?: SchoolWhereInput
    data: XOR<SchoolUpdateWithoutUsersInput, SchoolUncheckedUpdateWithoutUsersInput>
  }

  export type SchoolUpdateWithoutUsersInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUpdateManyWithoutSchoolNestedInput
    terms?: AcademicTermUpdateManyWithoutSchoolNestedInput
    classes?: ClassUpdateManyWithoutSchoolNestedInput
  }

  export type SchoolUncheckedUpdateWithoutUsersInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUncheckedUpdateManyWithoutSchoolNestedInput
    terms?: AcademicTermUncheckedUpdateManyWithoutSchoolNestedInput
    classes?: ClassUncheckedUpdateManyWithoutSchoolNestedInput
  }

  export type UserCreateWithoutTeacherProfileInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    studentProfile?: StudentProfileCreateNestedOneWithoutUserInput
    school?: SchoolCreateNestedOneWithoutUsersInput
  }

  export type UserUncheckedCreateWithoutTeacherProfileInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    schoolId?: string | null
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    studentProfile?: StudentProfileUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutTeacherProfileInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutTeacherProfileInput, UserUncheckedCreateWithoutTeacherProfileInput>
  }

  export type TeacherSubjectCreateWithoutTeacherInput = {
    id?: string
    createdAt?: Date | string
    subject: SubjectCreateNestedOneWithoutTeacherAssignmentsInput
    class: ClassCreateNestedOneWithoutSubjectAssignmentsInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectAssignmentsInput
  }

  export type TeacherSubjectUncheckedCreateWithoutTeacherInput = {
    id?: string
    subjectId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type TeacherSubjectCreateOrConnectWithoutTeacherInput = {
    where: TeacherSubjectWhereUniqueInput
    create: XOR<TeacherSubjectCreateWithoutTeacherInput, TeacherSubjectUncheckedCreateWithoutTeacherInput>
  }

  export type TeacherSubjectCreateManyTeacherInputEnvelope = {
    data: TeacherSubjectCreateManyTeacherInput | TeacherSubjectCreateManyTeacherInput[]
    skipDuplicates?: boolean
  }

  export type ClassTeacherCreateWithoutTeacherInput = {
    id?: string
    createdAt?: Date | string
    class: ClassCreateNestedOneWithoutClassTeachersInput
    classArm?: ClassArmCreateNestedOneWithoutClassTeachersInput
  }

  export type ClassTeacherUncheckedCreateWithoutTeacherInput = {
    id?: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type ClassTeacherCreateOrConnectWithoutTeacherInput = {
    where: ClassTeacherWhereUniqueInput
    create: XOR<ClassTeacherCreateWithoutTeacherInput, ClassTeacherUncheckedCreateWithoutTeacherInput>
  }

  export type ClassTeacherCreateManyTeacherInputEnvelope = {
    data: ClassTeacherCreateManyTeacherInput | ClassTeacherCreateManyTeacherInput[]
    skipDuplicates?: boolean
  }

  export type UserUpsertWithoutTeacherProfileInput = {
    update: XOR<UserUpdateWithoutTeacherProfileInput, UserUncheckedUpdateWithoutTeacherProfileInput>
    create: XOR<UserCreateWithoutTeacherProfileInput, UserUncheckedCreateWithoutTeacherProfileInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutTeacherProfileInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutTeacherProfileInput, UserUncheckedUpdateWithoutTeacherProfileInput>
  }

  export type UserUpdateWithoutTeacherProfileInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    studentProfile?: StudentProfileUpdateOneWithoutUserNestedInput
    school?: SchoolUpdateOneWithoutUsersNestedInput
  }

  export type UserUncheckedUpdateWithoutTeacherProfileInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    schoolId?: NullableStringFieldUpdateOperationsInput | string | null
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    studentProfile?: StudentProfileUncheckedUpdateOneWithoutUserNestedInput
  }

  export type TeacherSubjectUpsertWithWhereUniqueWithoutTeacherInput = {
    where: TeacherSubjectWhereUniqueInput
    update: XOR<TeacherSubjectUpdateWithoutTeacherInput, TeacherSubjectUncheckedUpdateWithoutTeacherInput>
    create: XOR<TeacherSubjectCreateWithoutTeacherInput, TeacherSubjectUncheckedCreateWithoutTeacherInput>
  }

  export type TeacherSubjectUpdateWithWhereUniqueWithoutTeacherInput = {
    where: TeacherSubjectWhereUniqueInput
    data: XOR<TeacherSubjectUpdateWithoutTeacherInput, TeacherSubjectUncheckedUpdateWithoutTeacherInput>
  }

  export type TeacherSubjectUpdateManyWithWhereWithoutTeacherInput = {
    where: TeacherSubjectScalarWhereInput
    data: XOR<TeacherSubjectUpdateManyMutationInput, TeacherSubjectUncheckedUpdateManyWithoutTeacherInput>
  }

  export type TeacherSubjectScalarWhereInput = {
    AND?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
    OR?: TeacherSubjectScalarWhereInput[]
    NOT?: TeacherSubjectScalarWhereInput | TeacherSubjectScalarWhereInput[]
    id?: StringFilter<"TeacherSubject"> | string
    teacherId?: StringFilter<"TeacherSubject"> | string
    subjectId?: StringFilter<"TeacherSubject"> | string
    classId?: StringFilter<"TeacherSubject"> | string
    classArmId?: StringNullableFilter<"TeacherSubject"> | string | null
    createdAt?: DateTimeFilter<"TeacherSubject"> | Date | string
  }

  export type ClassTeacherUpsertWithWhereUniqueWithoutTeacherInput = {
    where: ClassTeacherWhereUniqueInput
    update: XOR<ClassTeacherUpdateWithoutTeacherInput, ClassTeacherUncheckedUpdateWithoutTeacherInput>
    create: XOR<ClassTeacherCreateWithoutTeacherInput, ClassTeacherUncheckedCreateWithoutTeacherInput>
  }

  export type ClassTeacherUpdateWithWhereUniqueWithoutTeacherInput = {
    where: ClassTeacherWhereUniqueInput
    data: XOR<ClassTeacherUpdateWithoutTeacherInput, ClassTeacherUncheckedUpdateWithoutTeacherInput>
  }

  export type ClassTeacherUpdateManyWithWhereWithoutTeacherInput = {
    where: ClassTeacherScalarWhereInput
    data: XOR<ClassTeacherUpdateManyMutationInput, ClassTeacherUncheckedUpdateManyWithoutTeacherInput>
  }

  export type ClassTeacherScalarWhereInput = {
    AND?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
    OR?: ClassTeacherScalarWhereInput[]
    NOT?: ClassTeacherScalarWhereInput | ClassTeacherScalarWhereInput[]
    id?: StringFilter<"ClassTeacher"> | string
    teacherId?: StringFilter<"ClassTeacher"> | string
    classId?: StringFilter<"ClassTeacher"> | string
    classArmId?: StringNullableFilter<"ClassTeacher"> | string | null
    createdAt?: DateTimeFilter<"ClassTeacher"> | Date | string
  }

  export type TeacherProfileCreateWithoutSubjectAssignmentsInput = {
    id?: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    user: UserCreateNestedOneWithoutTeacherProfileInput
    classTeacherRoles?: ClassTeacherCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileUncheckedCreateWithoutSubjectAssignmentsInput = {
    id?: string
    userId: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    classTeacherRoles?: ClassTeacherUncheckedCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileCreateOrConnectWithoutSubjectAssignmentsInput = {
    where: TeacherProfileWhereUniqueInput
    create: XOR<TeacherProfileCreateWithoutSubjectAssignmentsInput, TeacherProfileUncheckedCreateWithoutSubjectAssignmentsInput>
  }

  export type SubjectCreateWithoutTeacherAssignmentsInput = {
    id?: string
    name: string
    status?: string
    scores?: ScoreCreateNestedManyWithoutSubjectInput
    class: ClassCreateNestedOneWithoutSubjectsInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectsInput
  }

  export type SubjectUncheckedCreateWithoutTeacherAssignmentsInput = {
    id?: string
    name: string
    classId: string
    classArmId?: string | null
    status?: string
    scores?: ScoreUncheckedCreateNestedManyWithoutSubjectInput
  }

  export type SubjectCreateOrConnectWithoutTeacherAssignmentsInput = {
    where: SubjectWhereUniqueInput
    create: XOR<SubjectCreateWithoutTeacherAssignmentsInput, SubjectUncheckedCreateWithoutTeacherAssignmentsInput>
  }

  export type ClassCreateWithoutSubjectAssignmentsInput = {
    id?: string
    name: string
    status?: string
    school: SchoolCreateNestedOneWithoutClassesInput
    students?: StudentProfileCreateNestedManyWithoutClassInput
    arms?: ClassArmCreateNestedManyWithoutClassInput
    subjects?: SubjectCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassInput
  }

  export type ClassUncheckedCreateWithoutSubjectAssignmentsInput = {
    id?: string
    name: string
    schoolId: string
    status?: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassInput
    arms?: ClassArmUncheckedCreateNestedManyWithoutClassInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassInput
  }

  export type ClassCreateOrConnectWithoutSubjectAssignmentsInput = {
    where: ClassWhereUniqueInput
    create: XOR<ClassCreateWithoutSubjectAssignmentsInput, ClassUncheckedCreateWithoutSubjectAssignmentsInput>
  }

  export type ClassArmCreateWithoutSubjectAssignmentsInput = {
    id?: string
    name: string
    class: ClassCreateNestedOneWithoutArmsInput
    students?: StudentProfileCreateNestedManyWithoutClassArmInput
    subjects?: SubjectCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmUncheckedCreateWithoutSubjectAssignmentsInput = {
    id?: string
    name: string
    classId: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassArmInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmCreateOrConnectWithoutSubjectAssignmentsInput = {
    where: ClassArmWhereUniqueInput
    create: XOR<ClassArmCreateWithoutSubjectAssignmentsInput, ClassArmUncheckedCreateWithoutSubjectAssignmentsInput>
  }

  export type TeacherProfileUpsertWithoutSubjectAssignmentsInput = {
    update: XOR<TeacherProfileUpdateWithoutSubjectAssignmentsInput, TeacherProfileUncheckedUpdateWithoutSubjectAssignmentsInput>
    create: XOR<TeacherProfileCreateWithoutSubjectAssignmentsInput, TeacherProfileUncheckedCreateWithoutSubjectAssignmentsInput>
    where?: TeacherProfileWhereInput
  }

  export type TeacherProfileUpdateToOneWithWhereWithoutSubjectAssignmentsInput = {
    where?: TeacherProfileWhereInput
    data: XOR<TeacherProfileUpdateWithoutSubjectAssignmentsInput, TeacherProfileUncheckedUpdateWithoutSubjectAssignmentsInput>
  }

  export type TeacherProfileUpdateWithoutSubjectAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    user?: UserUpdateOneRequiredWithoutTeacherProfileNestedInput
    classTeacherRoles?: ClassTeacherUpdateManyWithoutTeacherNestedInput
  }

  export type TeacherProfileUncheckedUpdateWithoutSubjectAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    classTeacherRoles?: ClassTeacherUncheckedUpdateManyWithoutTeacherNestedInput
  }

  export type SubjectUpsertWithoutTeacherAssignmentsInput = {
    update: XOR<SubjectUpdateWithoutTeacherAssignmentsInput, SubjectUncheckedUpdateWithoutTeacherAssignmentsInput>
    create: XOR<SubjectCreateWithoutTeacherAssignmentsInput, SubjectUncheckedCreateWithoutTeacherAssignmentsInput>
    where?: SubjectWhereInput
  }

  export type SubjectUpdateToOneWithWhereWithoutTeacherAssignmentsInput = {
    where?: SubjectWhereInput
    data: XOR<SubjectUpdateWithoutTeacherAssignmentsInput, SubjectUncheckedUpdateWithoutTeacherAssignmentsInput>
  }

  export type SubjectUpdateWithoutTeacherAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUpdateManyWithoutSubjectNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectsNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectsNestedInput
  }

  export type SubjectUncheckedUpdateWithoutTeacherAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUncheckedUpdateManyWithoutSubjectNestedInput
  }

  export type ClassUpsertWithoutSubjectAssignmentsInput = {
    update: XOR<ClassUpdateWithoutSubjectAssignmentsInput, ClassUncheckedUpdateWithoutSubjectAssignmentsInput>
    create: XOR<ClassCreateWithoutSubjectAssignmentsInput, ClassUncheckedCreateWithoutSubjectAssignmentsInput>
    where?: ClassWhereInput
  }

  export type ClassUpdateToOneWithWhereWithoutSubjectAssignmentsInput = {
    where?: ClassWhereInput
    data: XOR<ClassUpdateWithoutSubjectAssignmentsInput, ClassUncheckedUpdateWithoutSubjectAssignmentsInput>
  }

  export type ClassUpdateWithoutSubjectAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    school?: SchoolUpdateOneRequiredWithoutClassesNestedInput
    students?: StudentProfileUpdateManyWithoutClassNestedInput
    arms?: ClassArmUpdateManyWithoutClassNestedInput
    subjects?: SubjectUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateWithoutSubjectAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    schoolId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassNestedInput
    arms?: ClassArmUncheckedUpdateManyWithoutClassNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassNestedInput
  }

  export type ClassArmUpsertWithoutSubjectAssignmentsInput = {
    update: XOR<ClassArmUpdateWithoutSubjectAssignmentsInput, ClassArmUncheckedUpdateWithoutSubjectAssignmentsInput>
    create: XOR<ClassArmCreateWithoutSubjectAssignmentsInput, ClassArmUncheckedCreateWithoutSubjectAssignmentsInput>
    where?: ClassArmWhereInput
  }

  export type ClassArmUpdateToOneWithWhereWithoutSubjectAssignmentsInput = {
    where?: ClassArmWhereInput
    data: XOR<ClassArmUpdateWithoutSubjectAssignmentsInput, ClassArmUncheckedUpdateWithoutSubjectAssignmentsInput>
  }

  export type ClassArmUpdateWithoutSubjectAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    class?: ClassUpdateOneRequiredWithoutArmsNestedInput
    students?: StudentProfileUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmUncheckedUpdateWithoutSubjectAssignmentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassArmNestedInput
  }

  export type TeacherProfileCreateWithoutClassTeacherRolesInput = {
    id?: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    user: UserCreateNestedOneWithoutTeacherProfileInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileUncheckedCreateWithoutClassTeacherRolesInput = {
    id?: string
    userId: string
    firstName?: string
    lastName?: string
    phone?: string
    gender?: string | null
    address?: string | null
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutTeacherInput
  }

  export type TeacherProfileCreateOrConnectWithoutClassTeacherRolesInput = {
    where: TeacherProfileWhereUniqueInput
    create: XOR<TeacherProfileCreateWithoutClassTeacherRolesInput, TeacherProfileUncheckedCreateWithoutClassTeacherRolesInput>
  }

  export type ClassCreateWithoutClassTeachersInput = {
    id?: string
    name: string
    status?: string
    school: SchoolCreateNestedOneWithoutClassesInput
    students?: StudentProfileCreateNestedManyWithoutClassInput
    arms?: ClassArmCreateNestedManyWithoutClassInput
    subjects?: SubjectCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassInput
  }

  export type ClassUncheckedCreateWithoutClassTeachersInput = {
    id?: string
    name: string
    schoolId: string
    status?: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassInput
    arms?: ClassArmUncheckedCreateNestedManyWithoutClassInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassInput
  }

  export type ClassCreateOrConnectWithoutClassTeachersInput = {
    where: ClassWhereUniqueInput
    create: XOR<ClassCreateWithoutClassTeachersInput, ClassUncheckedCreateWithoutClassTeachersInput>
  }

  export type ClassArmCreateWithoutClassTeachersInput = {
    id?: string
    name: string
    class: ClassCreateNestedOneWithoutArmsInput
    students?: StudentProfileCreateNestedManyWithoutClassArmInput
    subjects?: SubjectCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmUncheckedCreateWithoutClassTeachersInput = {
    id?: string
    name: string
    classId: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassArmInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmCreateOrConnectWithoutClassTeachersInput = {
    where: ClassArmWhereUniqueInput
    create: XOR<ClassArmCreateWithoutClassTeachersInput, ClassArmUncheckedCreateWithoutClassTeachersInput>
  }

  export type TeacherProfileUpsertWithoutClassTeacherRolesInput = {
    update: XOR<TeacherProfileUpdateWithoutClassTeacherRolesInput, TeacherProfileUncheckedUpdateWithoutClassTeacherRolesInput>
    create: XOR<TeacherProfileCreateWithoutClassTeacherRolesInput, TeacherProfileUncheckedCreateWithoutClassTeacherRolesInput>
    where?: TeacherProfileWhereInput
  }

  export type TeacherProfileUpdateToOneWithWhereWithoutClassTeacherRolesInput = {
    where?: TeacherProfileWhereInput
    data: XOR<TeacherProfileUpdateWithoutClassTeacherRolesInput, TeacherProfileUncheckedUpdateWithoutClassTeacherRolesInput>
  }

  export type TeacherProfileUpdateWithoutClassTeacherRolesInput = {
    id?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    user?: UserUpdateOneRequiredWithoutTeacherProfileNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutTeacherNestedInput
  }

  export type TeacherProfileUncheckedUpdateWithoutClassTeacherRolesInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    phone?: StringFieldUpdateOperationsInput | string
    gender?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutTeacherNestedInput
  }

  export type ClassUpsertWithoutClassTeachersInput = {
    update: XOR<ClassUpdateWithoutClassTeachersInput, ClassUncheckedUpdateWithoutClassTeachersInput>
    create: XOR<ClassCreateWithoutClassTeachersInput, ClassUncheckedCreateWithoutClassTeachersInput>
    where?: ClassWhereInput
  }

  export type ClassUpdateToOneWithWhereWithoutClassTeachersInput = {
    where?: ClassWhereInput
    data: XOR<ClassUpdateWithoutClassTeachersInput, ClassUncheckedUpdateWithoutClassTeachersInput>
  }

  export type ClassUpdateWithoutClassTeachersInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    school?: SchoolUpdateOneRequiredWithoutClassesNestedInput
    students?: StudentProfileUpdateManyWithoutClassNestedInput
    arms?: ClassArmUpdateManyWithoutClassNestedInput
    subjects?: SubjectUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateWithoutClassTeachersInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    schoolId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassNestedInput
    arms?: ClassArmUncheckedUpdateManyWithoutClassNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassNestedInput
  }

  export type ClassArmUpsertWithoutClassTeachersInput = {
    update: XOR<ClassArmUpdateWithoutClassTeachersInput, ClassArmUncheckedUpdateWithoutClassTeachersInput>
    create: XOR<ClassArmCreateWithoutClassTeachersInput, ClassArmUncheckedCreateWithoutClassTeachersInput>
    where?: ClassArmWhereInput
  }

  export type ClassArmUpdateToOneWithWhereWithoutClassTeachersInput = {
    where?: ClassArmWhereInput
    data: XOR<ClassArmUpdateWithoutClassTeachersInput, ClassArmUncheckedUpdateWithoutClassTeachersInput>
  }

  export type ClassArmUpdateWithoutClassTeachersInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    class?: ClassUpdateOneRequiredWithoutArmsNestedInput
    students?: StudentProfileUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmUncheckedUpdateWithoutClassTeachersInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassArmNestedInput
  }

  export type ScoreCreateWithoutStudentInput = {
    id?: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    session: AcademicSessionCreateNestedOneWithoutScoresInput
    subject: SubjectCreateNestedOneWithoutScoresInput
    term: AcademicTermCreateNestedOneWithoutScoresInput
  }

  export type ScoreUncheckedCreateWithoutStudentInput = {
    id?: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
    termId: string
  }

  export type ScoreCreateOrConnectWithoutStudentInput = {
    where: ScoreWhereUniqueInput
    create: XOR<ScoreCreateWithoutStudentInput, ScoreUncheckedCreateWithoutStudentInput>
  }

  export type ScoreCreateManyStudentInputEnvelope = {
    data: ScoreCreateManyStudentInput | ScoreCreateManyStudentInput[]
    skipDuplicates?: boolean
  }

  export type ClassCreateWithoutStudentsInput = {
    id?: string
    name: string
    status?: string
    school: SchoolCreateNestedOneWithoutClassesInput
    arms?: ClassArmCreateNestedManyWithoutClassInput
    subjects?: SubjectCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassInput
  }

  export type ClassUncheckedCreateWithoutStudentsInput = {
    id?: string
    name: string
    schoolId: string
    status?: string
    arms?: ClassArmUncheckedCreateNestedManyWithoutClassInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassInput
  }

  export type ClassCreateOrConnectWithoutStudentsInput = {
    where: ClassWhereUniqueInput
    create: XOR<ClassCreateWithoutStudentsInput, ClassUncheckedCreateWithoutStudentsInput>
  }

  export type ClassArmCreateWithoutStudentsInput = {
    id?: string
    name: string
    class: ClassCreateNestedOneWithoutArmsInput
    subjects?: SubjectCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmUncheckedCreateWithoutStudentsInput = {
    id?: string
    name: string
    classId: string
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmCreateOrConnectWithoutStudentsInput = {
    where: ClassArmWhereUniqueInput
    create: XOR<ClassArmCreateWithoutStudentsInput, ClassArmUncheckedCreateWithoutStudentsInput>
  }

  export type UserCreateWithoutStudentProfileInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    teacherProfile?: TeacherProfileCreateNestedOneWithoutUserInput
    school?: SchoolCreateNestedOneWithoutUsersInput
  }

  export type UserUncheckedCreateWithoutStudentProfileInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    schoolId?: string | null
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    teacherProfile?: TeacherProfileUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutStudentProfileInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutStudentProfileInput, UserUncheckedCreateWithoutStudentProfileInput>
  }

  export type ScoreUpsertWithWhereUniqueWithoutStudentInput = {
    where: ScoreWhereUniqueInput
    update: XOR<ScoreUpdateWithoutStudentInput, ScoreUncheckedUpdateWithoutStudentInput>
    create: XOR<ScoreCreateWithoutStudentInput, ScoreUncheckedCreateWithoutStudentInput>
  }

  export type ScoreUpdateWithWhereUniqueWithoutStudentInput = {
    where: ScoreWhereUniqueInput
    data: XOR<ScoreUpdateWithoutStudentInput, ScoreUncheckedUpdateWithoutStudentInput>
  }

  export type ScoreUpdateManyWithWhereWithoutStudentInput = {
    where: ScoreScalarWhereInput
    data: XOR<ScoreUpdateManyMutationInput, ScoreUncheckedUpdateManyWithoutStudentInput>
  }

  export type ScoreScalarWhereInput = {
    AND?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
    OR?: ScoreScalarWhereInput[]
    NOT?: ScoreScalarWhereInput | ScoreScalarWhereInput[]
    id?: StringFilter<"Score"> | string
    studentId?: StringFilter<"Score"> | string
    subjectId?: StringFilter<"Score"> | string
    caScore?: FloatNullableFilter<"Score"> | number | null
    examScore?: FloatNullableFilter<"Score"> | number | null
    totalScore?: FloatNullableFilter<"Score"> | number | null
    createdAt?: DateTimeFilter<"Score"> | Date | string
    updatedAt?: DateTimeFilter<"Score"> | Date | string
    sessionId?: StringFilter<"Score"> | string
    termId?: StringFilter<"Score"> | string
  }

  export type ClassUpsertWithoutStudentsInput = {
    update: XOR<ClassUpdateWithoutStudentsInput, ClassUncheckedUpdateWithoutStudentsInput>
    create: XOR<ClassCreateWithoutStudentsInput, ClassUncheckedCreateWithoutStudentsInput>
    where?: ClassWhereInput
  }

  export type ClassUpdateToOneWithWhereWithoutStudentsInput = {
    where?: ClassWhereInput
    data: XOR<ClassUpdateWithoutStudentsInput, ClassUncheckedUpdateWithoutStudentsInput>
  }

  export type ClassUpdateWithoutStudentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    school?: SchoolUpdateOneRequiredWithoutClassesNestedInput
    arms?: ClassArmUpdateManyWithoutClassNestedInput
    subjects?: SubjectUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateWithoutStudentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    schoolId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    arms?: ClassArmUncheckedUpdateManyWithoutClassNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassNestedInput
  }

  export type ClassArmUpsertWithoutStudentsInput = {
    update: XOR<ClassArmUpdateWithoutStudentsInput, ClassArmUncheckedUpdateWithoutStudentsInput>
    create: XOR<ClassArmCreateWithoutStudentsInput, ClassArmUncheckedCreateWithoutStudentsInput>
    where?: ClassArmWhereInput
  }

  export type ClassArmUpdateToOneWithWhereWithoutStudentsInput = {
    where?: ClassArmWhereInput
    data: XOR<ClassArmUpdateWithoutStudentsInput, ClassArmUncheckedUpdateWithoutStudentsInput>
  }

  export type ClassArmUpdateWithoutStudentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    class?: ClassUpdateOneRequiredWithoutArmsNestedInput
    subjects?: SubjectUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmUncheckedUpdateWithoutStudentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    subjects?: SubjectUncheckedUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassArmNestedInput
  }

  export type UserUpsertWithoutStudentProfileInput = {
    update: XOR<UserUpdateWithoutStudentProfileInput, UserUncheckedUpdateWithoutStudentProfileInput>
    create: XOR<UserCreateWithoutStudentProfileInput, UserUncheckedCreateWithoutStudentProfileInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutStudentProfileInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutStudentProfileInput, UserUncheckedUpdateWithoutStudentProfileInput>
  }

  export type UserUpdateWithoutStudentProfileInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacherProfile?: TeacherProfileUpdateOneWithoutUserNestedInput
    school?: SchoolUpdateOneWithoutUsersNestedInput
  }

  export type UserUncheckedUpdateWithoutStudentProfileInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    schoolId?: NullableStringFieldUpdateOperationsInput | string | null
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacherProfile?: TeacherProfileUncheckedUpdateOneWithoutUserNestedInput
  }

  export type SchoolCreateWithoutSessionsInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    terms?: AcademicTermCreateNestedManyWithoutSchoolInput
    classes?: ClassCreateNestedManyWithoutSchoolInput
    users?: UserCreateNestedManyWithoutSchoolInput
  }

  export type SchoolUncheckedCreateWithoutSessionsInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    terms?: AcademicTermUncheckedCreateNestedManyWithoutSchoolInput
    classes?: ClassUncheckedCreateNestedManyWithoutSchoolInput
    users?: UserUncheckedCreateNestedManyWithoutSchoolInput
  }

  export type SchoolCreateOrConnectWithoutSessionsInput = {
    where: SchoolWhereUniqueInput
    create: XOR<SchoolCreateWithoutSessionsInput, SchoolUncheckedCreateWithoutSessionsInput>
  }

  export type AcademicTermCreateWithoutSessionInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    school: SchoolCreateNestedOneWithoutTermsInput
    scores?: ScoreCreateNestedManyWithoutTermInput
  }

  export type AcademicTermUncheckedCreateWithoutSessionInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    createdAt?: Date | string
    updatedAt?: Date | string
    scores?: ScoreUncheckedCreateNestedManyWithoutTermInput
  }

  export type AcademicTermCreateOrConnectWithoutSessionInput = {
    where: AcademicTermWhereUniqueInput
    create: XOR<AcademicTermCreateWithoutSessionInput, AcademicTermUncheckedCreateWithoutSessionInput>
  }

  export type AcademicTermCreateManySessionInputEnvelope = {
    data: AcademicTermCreateManySessionInput | AcademicTermCreateManySessionInput[]
    skipDuplicates?: boolean
  }

  export type ScoreCreateWithoutSessionInput = {
    id?: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    student: StudentProfileCreateNestedOneWithoutScoresInput
    subject: SubjectCreateNestedOneWithoutScoresInput
    term: AcademicTermCreateNestedOneWithoutScoresInput
  }

  export type ScoreUncheckedCreateWithoutSessionInput = {
    id?: string
    studentId: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    termId: string
  }

  export type ScoreCreateOrConnectWithoutSessionInput = {
    where: ScoreWhereUniqueInput
    create: XOR<ScoreCreateWithoutSessionInput, ScoreUncheckedCreateWithoutSessionInput>
  }

  export type ScoreCreateManySessionInputEnvelope = {
    data: ScoreCreateManySessionInput | ScoreCreateManySessionInput[]
    skipDuplicates?: boolean
  }

  export type SchoolUpsertWithoutSessionsInput = {
    update: XOR<SchoolUpdateWithoutSessionsInput, SchoolUncheckedUpdateWithoutSessionsInput>
    create: XOR<SchoolCreateWithoutSessionsInput, SchoolUncheckedCreateWithoutSessionsInput>
    where?: SchoolWhereInput
  }

  export type SchoolUpdateToOneWithWhereWithoutSessionsInput = {
    where?: SchoolWhereInput
    data: XOR<SchoolUpdateWithoutSessionsInput, SchoolUncheckedUpdateWithoutSessionsInput>
  }

  export type SchoolUpdateWithoutSessionsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    terms?: AcademicTermUpdateManyWithoutSchoolNestedInput
    classes?: ClassUpdateManyWithoutSchoolNestedInput
    users?: UserUpdateManyWithoutSchoolNestedInput
  }

  export type SchoolUncheckedUpdateWithoutSessionsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    terms?: AcademicTermUncheckedUpdateManyWithoutSchoolNestedInput
    classes?: ClassUncheckedUpdateManyWithoutSchoolNestedInput
    users?: UserUncheckedUpdateManyWithoutSchoolNestedInput
  }

  export type AcademicTermUpsertWithWhereUniqueWithoutSessionInput = {
    where: AcademicTermWhereUniqueInput
    update: XOR<AcademicTermUpdateWithoutSessionInput, AcademicTermUncheckedUpdateWithoutSessionInput>
    create: XOR<AcademicTermCreateWithoutSessionInput, AcademicTermUncheckedCreateWithoutSessionInput>
  }

  export type AcademicTermUpdateWithWhereUniqueWithoutSessionInput = {
    where: AcademicTermWhereUniqueInput
    data: XOR<AcademicTermUpdateWithoutSessionInput, AcademicTermUncheckedUpdateWithoutSessionInput>
  }

  export type AcademicTermUpdateManyWithWhereWithoutSessionInput = {
    where: AcademicTermScalarWhereInput
    data: XOR<AcademicTermUpdateManyMutationInput, AcademicTermUncheckedUpdateManyWithoutSessionInput>
  }

  export type ScoreUpsertWithWhereUniqueWithoutSessionInput = {
    where: ScoreWhereUniqueInput
    update: XOR<ScoreUpdateWithoutSessionInput, ScoreUncheckedUpdateWithoutSessionInput>
    create: XOR<ScoreCreateWithoutSessionInput, ScoreUncheckedCreateWithoutSessionInput>
  }

  export type ScoreUpdateWithWhereUniqueWithoutSessionInput = {
    where: ScoreWhereUniqueInput
    data: XOR<ScoreUpdateWithoutSessionInput, ScoreUncheckedUpdateWithoutSessionInput>
  }

  export type ScoreUpdateManyWithWhereWithoutSessionInput = {
    where: ScoreScalarWhereInput
    data: XOR<ScoreUpdateManyMutationInput, ScoreUncheckedUpdateManyWithoutSessionInput>
  }

  export type SchoolCreateWithoutTermsInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionCreateNestedManyWithoutSchoolInput
    classes?: ClassCreateNestedManyWithoutSchoolInput
    users?: UserCreateNestedManyWithoutSchoolInput
  }

  export type SchoolUncheckedCreateWithoutTermsInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionUncheckedCreateNestedManyWithoutSchoolInput
    classes?: ClassUncheckedCreateNestedManyWithoutSchoolInput
    users?: UserUncheckedCreateNestedManyWithoutSchoolInput
  }

  export type SchoolCreateOrConnectWithoutTermsInput = {
    where: SchoolWhereUniqueInput
    create: XOR<SchoolCreateWithoutTermsInput, SchoolUncheckedCreateWithoutTermsInput>
  }

  export type AcademicSessionCreateWithoutTermsInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    school: SchoolCreateNestedOneWithoutSessionsInput
    scores?: ScoreCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionUncheckedCreateWithoutTermsInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    createdAt?: Date | string
    updatedAt?: Date | string
    scores?: ScoreUncheckedCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionCreateOrConnectWithoutTermsInput = {
    where: AcademicSessionWhereUniqueInput
    create: XOR<AcademicSessionCreateWithoutTermsInput, AcademicSessionUncheckedCreateWithoutTermsInput>
  }

  export type ScoreCreateWithoutTermInput = {
    id?: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    session: AcademicSessionCreateNestedOneWithoutScoresInput
    student: StudentProfileCreateNestedOneWithoutScoresInput
    subject: SubjectCreateNestedOneWithoutScoresInput
  }

  export type ScoreUncheckedCreateWithoutTermInput = {
    id?: string
    studentId: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
  }

  export type ScoreCreateOrConnectWithoutTermInput = {
    where: ScoreWhereUniqueInput
    create: XOR<ScoreCreateWithoutTermInput, ScoreUncheckedCreateWithoutTermInput>
  }

  export type ScoreCreateManyTermInputEnvelope = {
    data: ScoreCreateManyTermInput | ScoreCreateManyTermInput[]
    skipDuplicates?: boolean
  }

  export type SchoolUpsertWithoutTermsInput = {
    update: XOR<SchoolUpdateWithoutTermsInput, SchoolUncheckedUpdateWithoutTermsInput>
    create: XOR<SchoolCreateWithoutTermsInput, SchoolUncheckedCreateWithoutTermsInput>
    where?: SchoolWhereInput
  }

  export type SchoolUpdateToOneWithWhereWithoutTermsInput = {
    where?: SchoolWhereInput
    data: XOR<SchoolUpdateWithoutTermsInput, SchoolUncheckedUpdateWithoutTermsInput>
  }

  export type SchoolUpdateWithoutTermsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUpdateManyWithoutSchoolNestedInput
    classes?: ClassUpdateManyWithoutSchoolNestedInput
    users?: UserUpdateManyWithoutSchoolNestedInput
  }

  export type SchoolUncheckedUpdateWithoutTermsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUncheckedUpdateManyWithoutSchoolNestedInput
    classes?: ClassUncheckedUpdateManyWithoutSchoolNestedInput
    users?: UserUncheckedUpdateManyWithoutSchoolNestedInput
  }

  export type AcademicSessionUpsertWithoutTermsInput = {
    update: XOR<AcademicSessionUpdateWithoutTermsInput, AcademicSessionUncheckedUpdateWithoutTermsInput>
    create: XOR<AcademicSessionCreateWithoutTermsInput, AcademicSessionUncheckedCreateWithoutTermsInput>
    where?: AcademicSessionWhereInput
  }

  export type AcademicSessionUpdateToOneWithWhereWithoutTermsInput = {
    where?: AcademicSessionWhereInput
    data: XOR<AcademicSessionUpdateWithoutTermsInput, AcademicSessionUncheckedUpdateWithoutTermsInput>
  }

  export type AcademicSessionUpdateWithoutTermsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    school?: SchoolUpdateOneRequiredWithoutSessionsNestedInput
    scores?: ScoreUpdateManyWithoutSessionNestedInput
  }

  export type AcademicSessionUncheckedUpdateWithoutTermsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    scores?: ScoreUncheckedUpdateManyWithoutSessionNestedInput
  }

  export type ScoreUpsertWithWhereUniqueWithoutTermInput = {
    where: ScoreWhereUniqueInput
    update: XOR<ScoreUpdateWithoutTermInput, ScoreUncheckedUpdateWithoutTermInput>
    create: XOR<ScoreCreateWithoutTermInput, ScoreUncheckedCreateWithoutTermInput>
  }

  export type ScoreUpdateWithWhereUniqueWithoutTermInput = {
    where: ScoreWhereUniqueInput
    data: XOR<ScoreUpdateWithoutTermInput, ScoreUncheckedUpdateWithoutTermInput>
  }

  export type ScoreUpdateManyWithWhereWithoutTermInput = {
    where: ScoreScalarWhereInput
    data: XOR<ScoreUpdateManyMutationInput, ScoreUncheckedUpdateManyWithoutTermInput>
  }

  export type SchoolCreateWithoutClassesInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionCreateNestedManyWithoutSchoolInput
    terms?: AcademicTermCreateNestedManyWithoutSchoolInput
    users?: UserCreateNestedManyWithoutSchoolInput
  }

  export type SchoolUncheckedCreateWithoutClassesInput = {
    id?: string
    name: string
    subdomain: string
    logoUrl?: string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessions?: AcademicSessionUncheckedCreateNestedManyWithoutSchoolInput
    terms?: AcademicTermUncheckedCreateNestedManyWithoutSchoolInput
    users?: UserUncheckedCreateNestedManyWithoutSchoolInput
  }

  export type SchoolCreateOrConnectWithoutClassesInput = {
    where: SchoolWhereUniqueInput
    create: XOR<SchoolCreateWithoutClassesInput, SchoolUncheckedCreateWithoutClassesInput>
  }

  export type StudentProfileCreateWithoutClassInput = {
    id?: string
    admissionNumber: string
    status?: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreCreateNestedManyWithoutStudentInput
    classArm?: ClassArmCreateNestedOneWithoutStudentsInput
    user: UserCreateNestedOneWithoutStudentProfileInput
  }

  export type StudentProfileUncheckedCreateWithoutClassInput = {
    id?: string
    userId: string
    admissionNumber: string
    status?: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    classArmId?: string | null
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreUncheckedCreateNestedManyWithoutStudentInput
  }

  export type StudentProfileCreateOrConnectWithoutClassInput = {
    where: StudentProfileWhereUniqueInput
    create: XOR<StudentProfileCreateWithoutClassInput, StudentProfileUncheckedCreateWithoutClassInput>
  }

  export type StudentProfileCreateManyClassInputEnvelope = {
    data: StudentProfileCreateManyClassInput | StudentProfileCreateManyClassInput[]
    skipDuplicates?: boolean
  }

  export type ClassArmCreateWithoutClassInput = {
    id?: string
    name: string
    students?: StudentProfileCreateNestedManyWithoutClassArmInput
    subjects?: SubjectCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmUncheckedCreateWithoutClassInput = {
    id?: string
    name: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassArmInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmCreateOrConnectWithoutClassInput = {
    where: ClassArmWhereUniqueInput
    create: XOR<ClassArmCreateWithoutClassInput, ClassArmUncheckedCreateWithoutClassInput>
  }

  export type ClassArmCreateManyClassInputEnvelope = {
    data: ClassArmCreateManyClassInput | ClassArmCreateManyClassInput[]
    skipDuplicates?: boolean
  }

  export type SubjectCreateWithoutClassInput = {
    id?: string
    name: string
    status?: string
    scores?: ScoreCreateNestedManyWithoutSubjectInput
    teacherAssignments?: TeacherSubjectCreateNestedManyWithoutSubjectInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectsInput
  }

  export type SubjectUncheckedCreateWithoutClassInput = {
    id?: string
    name: string
    classArmId?: string | null
    status?: string
    scores?: ScoreUncheckedCreateNestedManyWithoutSubjectInput
    teacherAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutSubjectInput
  }

  export type SubjectCreateOrConnectWithoutClassInput = {
    where: SubjectWhereUniqueInput
    create: XOR<SubjectCreateWithoutClassInput, SubjectUncheckedCreateWithoutClassInput>
  }

  export type SubjectCreateManyClassInputEnvelope = {
    data: SubjectCreateManyClassInput | SubjectCreateManyClassInput[]
    skipDuplicates?: boolean
  }

  export type TeacherSubjectCreateWithoutClassInput = {
    id?: string
    createdAt?: Date | string
    teacher: TeacherProfileCreateNestedOneWithoutSubjectAssignmentsInput
    subject: SubjectCreateNestedOneWithoutTeacherAssignmentsInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectAssignmentsInput
  }

  export type TeacherSubjectUncheckedCreateWithoutClassInput = {
    id?: string
    teacherId: string
    subjectId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type TeacherSubjectCreateOrConnectWithoutClassInput = {
    where: TeacherSubjectWhereUniqueInput
    create: XOR<TeacherSubjectCreateWithoutClassInput, TeacherSubjectUncheckedCreateWithoutClassInput>
  }

  export type TeacherSubjectCreateManyClassInputEnvelope = {
    data: TeacherSubjectCreateManyClassInput | TeacherSubjectCreateManyClassInput[]
    skipDuplicates?: boolean
  }

  export type ClassTeacherCreateWithoutClassInput = {
    id?: string
    createdAt?: Date | string
    teacher: TeacherProfileCreateNestedOneWithoutClassTeacherRolesInput
    classArm?: ClassArmCreateNestedOneWithoutClassTeachersInput
  }

  export type ClassTeacherUncheckedCreateWithoutClassInput = {
    id?: string
    teacherId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type ClassTeacherCreateOrConnectWithoutClassInput = {
    where: ClassTeacherWhereUniqueInput
    create: XOR<ClassTeacherCreateWithoutClassInput, ClassTeacherUncheckedCreateWithoutClassInput>
  }

  export type ClassTeacherCreateManyClassInputEnvelope = {
    data: ClassTeacherCreateManyClassInput | ClassTeacherCreateManyClassInput[]
    skipDuplicates?: boolean
  }

  export type SchoolUpsertWithoutClassesInput = {
    update: XOR<SchoolUpdateWithoutClassesInput, SchoolUncheckedUpdateWithoutClassesInput>
    create: XOR<SchoolCreateWithoutClassesInput, SchoolUncheckedCreateWithoutClassesInput>
    where?: SchoolWhereInput
  }

  export type SchoolUpdateToOneWithWhereWithoutClassesInput = {
    where?: SchoolWhereInput
    data: XOR<SchoolUpdateWithoutClassesInput, SchoolUncheckedUpdateWithoutClassesInput>
  }

  export type SchoolUpdateWithoutClassesInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUpdateManyWithoutSchoolNestedInput
    terms?: AcademicTermUpdateManyWithoutSchoolNestedInput
    users?: UserUpdateManyWithoutSchoolNestedInput
  }

  export type SchoolUncheckedUpdateWithoutClassesInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    subdomain?: StringFieldUpdateOperationsInput | string
    logoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessions?: AcademicSessionUncheckedUpdateManyWithoutSchoolNestedInput
    terms?: AcademicTermUncheckedUpdateManyWithoutSchoolNestedInput
    users?: UserUncheckedUpdateManyWithoutSchoolNestedInput
  }

  export type StudentProfileUpsertWithWhereUniqueWithoutClassInput = {
    where: StudentProfileWhereUniqueInput
    update: XOR<StudentProfileUpdateWithoutClassInput, StudentProfileUncheckedUpdateWithoutClassInput>
    create: XOR<StudentProfileCreateWithoutClassInput, StudentProfileUncheckedCreateWithoutClassInput>
  }

  export type StudentProfileUpdateWithWhereUniqueWithoutClassInput = {
    where: StudentProfileWhereUniqueInput
    data: XOR<StudentProfileUpdateWithoutClassInput, StudentProfileUncheckedUpdateWithoutClassInput>
  }

  export type StudentProfileUpdateManyWithWhereWithoutClassInput = {
    where: StudentProfileScalarWhereInput
    data: XOR<StudentProfileUpdateManyMutationInput, StudentProfileUncheckedUpdateManyWithoutClassInput>
  }

  export type StudentProfileScalarWhereInput = {
    AND?: StudentProfileScalarWhereInput | StudentProfileScalarWhereInput[]
    OR?: StudentProfileScalarWhereInput[]
    NOT?: StudentProfileScalarWhereInput | StudentProfileScalarWhereInput[]
    id?: StringFilter<"StudentProfile"> | string
    userId?: StringFilter<"StudentProfile"> | string
    admissionNumber?: StringFilter<"StudentProfile"> | string
    status?: StringFilter<"StudentProfile"> | string
    classId?: StringFilter<"StudentProfile"> | string
    firstName?: StringFilter<"StudentProfile"> | string
    lastName?: StringFilter<"StudentProfile"> | string
    middleName?: StringNullableFilter<"StudentProfile"> | string | null
    gender?: StringFilter<"StudentProfile"> | string
    dateOfBirth?: DateTimeFilter<"StudentProfile"> | Date | string
    classArmId?: StringNullableFilter<"StudentProfile"> | string | null
    enrollmentDate?: DateTimeFilter<"StudentProfile"> | Date | string
    parentName?: StringFilter<"StudentProfile"> | string
    parentPhone?: StringFilter<"StudentProfile"> | string
    parentEmail?: StringNullableFilter<"StudentProfile"> | string | null
    parentAddress?: StringNullableFilter<"StudentProfile"> | string | null
    passportPhoto?: StringNullableFilter<"StudentProfile"> | string | null
  }

  export type ClassArmUpsertWithWhereUniqueWithoutClassInput = {
    where: ClassArmWhereUniqueInput
    update: XOR<ClassArmUpdateWithoutClassInput, ClassArmUncheckedUpdateWithoutClassInput>
    create: XOR<ClassArmCreateWithoutClassInput, ClassArmUncheckedCreateWithoutClassInput>
  }

  export type ClassArmUpdateWithWhereUniqueWithoutClassInput = {
    where: ClassArmWhereUniqueInput
    data: XOR<ClassArmUpdateWithoutClassInput, ClassArmUncheckedUpdateWithoutClassInput>
  }

  export type ClassArmUpdateManyWithWhereWithoutClassInput = {
    where: ClassArmScalarWhereInput
    data: XOR<ClassArmUpdateManyMutationInput, ClassArmUncheckedUpdateManyWithoutClassInput>
  }

  export type ClassArmScalarWhereInput = {
    AND?: ClassArmScalarWhereInput | ClassArmScalarWhereInput[]
    OR?: ClassArmScalarWhereInput[]
    NOT?: ClassArmScalarWhereInput | ClassArmScalarWhereInput[]
    id?: StringFilter<"ClassArm"> | string
    name?: StringFilter<"ClassArm"> | string
    classId?: StringFilter<"ClassArm"> | string
  }

  export type SubjectUpsertWithWhereUniqueWithoutClassInput = {
    where: SubjectWhereUniqueInput
    update: XOR<SubjectUpdateWithoutClassInput, SubjectUncheckedUpdateWithoutClassInput>
    create: XOR<SubjectCreateWithoutClassInput, SubjectUncheckedCreateWithoutClassInput>
  }

  export type SubjectUpdateWithWhereUniqueWithoutClassInput = {
    where: SubjectWhereUniqueInput
    data: XOR<SubjectUpdateWithoutClassInput, SubjectUncheckedUpdateWithoutClassInput>
  }

  export type SubjectUpdateManyWithWhereWithoutClassInput = {
    where: SubjectScalarWhereInput
    data: XOR<SubjectUpdateManyMutationInput, SubjectUncheckedUpdateManyWithoutClassInput>
  }

  export type SubjectScalarWhereInput = {
    AND?: SubjectScalarWhereInput | SubjectScalarWhereInput[]
    OR?: SubjectScalarWhereInput[]
    NOT?: SubjectScalarWhereInput | SubjectScalarWhereInput[]
    id?: StringFilter<"Subject"> | string
    name?: StringFilter<"Subject"> | string
    classId?: StringFilter<"Subject"> | string
    classArmId?: StringNullableFilter<"Subject"> | string | null
    status?: StringFilter<"Subject"> | string
  }

  export type TeacherSubjectUpsertWithWhereUniqueWithoutClassInput = {
    where: TeacherSubjectWhereUniqueInput
    update: XOR<TeacherSubjectUpdateWithoutClassInput, TeacherSubjectUncheckedUpdateWithoutClassInput>
    create: XOR<TeacherSubjectCreateWithoutClassInput, TeacherSubjectUncheckedCreateWithoutClassInput>
  }

  export type TeacherSubjectUpdateWithWhereUniqueWithoutClassInput = {
    where: TeacherSubjectWhereUniqueInput
    data: XOR<TeacherSubjectUpdateWithoutClassInput, TeacherSubjectUncheckedUpdateWithoutClassInput>
  }

  export type TeacherSubjectUpdateManyWithWhereWithoutClassInput = {
    where: TeacherSubjectScalarWhereInput
    data: XOR<TeacherSubjectUpdateManyMutationInput, TeacherSubjectUncheckedUpdateManyWithoutClassInput>
  }

  export type ClassTeacherUpsertWithWhereUniqueWithoutClassInput = {
    where: ClassTeacherWhereUniqueInput
    update: XOR<ClassTeacherUpdateWithoutClassInput, ClassTeacherUncheckedUpdateWithoutClassInput>
    create: XOR<ClassTeacherCreateWithoutClassInput, ClassTeacherUncheckedCreateWithoutClassInput>
  }

  export type ClassTeacherUpdateWithWhereUniqueWithoutClassInput = {
    where: ClassTeacherWhereUniqueInput
    data: XOR<ClassTeacherUpdateWithoutClassInput, ClassTeacherUncheckedUpdateWithoutClassInput>
  }

  export type ClassTeacherUpdateManyWithWhereWithoutClassInput = {
    where: ClassTeacherScalarWhereInput
    data: XOR<ClassTeacherUpdateManyMutationInput, ClassTeacherUncheckedUpdateManyWithoutClassInput>
  }

  export type ClassCreateWithoutArmsInput = {
    id?: string
    name: string
    status?: string
    school: SchoolCreateNestedOneWithoutClassesInput
    students?: StudentProfileCreateNestedManyWithoutClassInput
    subjects?: SubjectCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassInput
  }

  export type ClassUncheckedCreateWithoutArmsInput = {
    id?: string
    name: string
    schoolId: string
    status?: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassInput
    subjects?: SubjectUncheckedCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassInput
  }

  export type ClassCreateOrConnectWithoutArmsInput = {
    where: ClassWhereUniqueInput
    create: XOR<ClassCreateWithoutArmsInput, ClassUncheckedCreateWithoutArmsInput>
  }

  export type StudentProfileCreateWithoutClassArmInput = {
    id?: string
    admissionNumber: string
    status?: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreCreateNestedManyWithoutStudentInput
    class: ClassCreateNestedOneWithoutStudentsInput
    user: UserCreateNestedOneWithoutStudentProfileInput
  }

  export type StudentProfileUncheckedCreateWithoutClassArmInput = {
    id?: string
    userId: string
    admissionNumber: string
    status?: string
    classId: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    scores?: ScoreUncheckedCreateNestedManyWithoutStudentInput
  }

  export type StudentProfileCreateOrConnectWithoutClassArmInput = {
    where: StudentProfileWhereUniqueInput
    create: XOR<StudentProfileCreateWithoutClassArmInput, StudentProfileUncheckedCreateWithoutClassArmInput>
  }

  export type StudentProfileCreateManyClassArmInputEnvelope = {
    data: StudentProfileCreateManyClassArmInput | StudentProfileCreateManyClassArmInput[]
    skipDuplicates?: boolean
  }

  export type SubjectCreateWithoutClassArmInput = {
    id?: string
    name: string
    status?: string
    scores?: ScoreCreateNestedManyWithoutSubjectInput
    teacherAssignments?: TeacherSubjectCreateNestedManyWithoutSubjectInput
    class: ClassCreateNestedOneWithoutSubjectsInput
  }

  export type SubjectUncheckedCreateWithoutClassArmInput = {
    id?: string
    name: string
    classId: string
    status?: string
    scores?: ScoreUncheckedCreateNestedManyWithoutSubjectInput
    teacherAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutSubjectInput
  }

  export type SubjectCreateOrConnectWithoutClassArmInput = {
    where: SubjectWhereUniqueInput
    create: XOR<SubjectCreateWithoutClassArmInput, SubjectUncheckedCreateWithoutClassArmInput>
  }

  export type SubjectCreateManyClassArmInputEnvelope = {
    data: SubjectCreateManyClassArmInput | SubjectCreateManyClassArmInput[]
    skipDuplicates?: boolean
  }

  export type TeacherSubjectCreateWithoutClassArmInput = {
    id?: string
    createdAt?: Date | string
    teacher: TeacherProfileCreateNestedOneWithoutSubjectAssignmentsInput
    subject: SubjectCreateNestedOneWithoutTeacherAssignmentsInput
    class: ClassCreateNestedOneWithoutSubjectAssignmentsInput
  }

  export type TeacherSubjectUncheckedCreateWithoutClassArmInput = {
    id?: string
    teacherId: string
    subjectId: string
    classId: string
    createdAt?: Date | string
  }

  export type TeacherSubjectCreateOrConnectWithoutClassArmInput = {
    where: TeacherSubjectWhereUniqueInput
    create: XOR<TeacherSubjectCreateWithoutClassArmInput, TeacherSubjectUncheckedCreateWithoutClassArmInput>
  }

  export type TeacherSubjectCreateManyClassArmInputEnvelope = {
    data: TeacherSubjectCreateManyClassArmInput | TeacherSubjectCreateManyClassArmInput[]
    skipDuplicates?: boolean
  }

  export type ClassTeacherCreateWithoutClassArmInput = {
    id?: string
    createdAt?: Date | string
    teacher: TeacherProfileCreateNestedOneWithoutClassTeacherRolesInput
    class: ClassCreateNestedOneWithoutClassTeachersInput
  }

  export type ClassTeacherUncheckedCreateWithoutClassArmInput = {
    id?: string
    teacherId: string
    classId: string
    createdAt?: Date | string
  }

  export type ClassTeacherCreateOrConnectWithoutClassArmInput = {
    where: ClassTeacherWhereUniqueInput
    create: XOR<ClassTeacherCreateWithoutClassArmInput, ClassTeacherUncheckedCreateWithoutClassArmInput>
  }

  export type ClassTeacherCreateManyClassArmInputEnvelope = {
    data: ClassTeacherCreateManyClassArmInput | ClassTeacherCreateManyClassArmInput[]
    skipDuplicates?: boolean
  }

  export type ClassUpsertWithoutArmsInput = {
    update: XOR<ClassUpdateWithoutArmsInput, ClassUncheckedUpdateWithoutArmsInput>
    create: XOR<ClassCreateWithoutArmsInput, ClassUncheckedCreateWithoutArmsInput>
    where?: ClassWhereInput
  }

  export type ClassUpdateToOneWithWhereWithoutArmsInput = {
    where?: ClassWhereInput
    data: XOR<ClassUpdateWithoutArmsInput, ClassUncheckedUpdateWithoutArmsInput>
  }

  export type ClassUpdateWithoutArmsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    school?: SchoolUpdateOneRequiredWithoutClassesNestedInput
    students?: StudentProfileUpdateManyWithoutClassNestedInput
    subjects?: SubjectUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateWithoutArmsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    schoolId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassNestedInput
  }

  export type StudentProfileUpsertWithWhereUniqueWithoutClassArmInput = {
    where: StudentProfileWhereUniqueInput
    update: XOR<StudentProfileUpdateWithoutClassArmInput, StudentProfileUncheckedUpdateWithoutClassArmInput>
    create: XOR<StudentProfileCreateWithoutClassArmInput, StudentProfileUncheckedCreateWithoutClassArmInput>
  }

  export type StudentProfileUpdateWithWhereUniqueWithoutClassArmInput = {
    where: StudentProfileWhereUniqueInput
    data: XOR<StudentProfileUpdateWithoutClassArmInput, StudentProfileUncheckedUpdateWithoutClassArmInput>
  }

  export type StudentProfileUpdateManyWithWhereWithoutClassArmInput = {
    where: StudentProfileScalarWhereInput
    data: XOR<StudentProfileUpdateManyMutationInput, StudentProfileUncheckedUpdateManyWithoutClassArmInput>
  }

  export type SubjectUpsertWithWhereUniqueWithoutClassArmInput = {
    where: SubjectWhereUniqueInput
    update: XOR<SubjectUpdateWithoutClassArmInput, SubjectUncheckedUpdateWithoutClassArmInput>
    create: XOR<SubjectCreateWithoutClassArmInput, SubjectUncheckedCreateWithoutClassArmInput>
  }

  export type SubjectUpdateWithWhereUniqueWithoutClassArmInput = {
    where: SubjectWhereUniqueInput
    data: XOR<SubjectUpdateWithoutClassArmInput, SubjectUncheckedUpdateWithoutClassArmInput>
  }

  export type SubjectUpdateManyWithWhereWithoutClassArmInput = {
    where: SubjectScalarWhereInput
    data: XOR<SubjectUpdateManyMutationInput, SubjectUncheckedUpdateManyWithoutClassArmInput>
  }

  export type TeacherSubjectUpsertWithWhereUniqueWithoutClassArmInput = {
    where: TeacherSubjectWhereUniqueInput
    update: XOR<TeacherSubjectUpdateWithoutClassArmInput, TeacherSubjectUncheckedUpdateWithoutClassArmInput>
    create: XOR<TeacherSubjectCreateWithoutClassArmInput, TeacherSubjectUncheckedCreateWithoutClassArmInput>
  }

  export type TeacherSubjectUpdateWithWhereUniqueWithoutClassArmInput = {
    where: TeacherSubjectWhereUniqueInput
    data: XOR<TeacherSubjectUpdateWithoutClassArmInput, TeacherSubjectUncheckedUpdateWithoutClassArmInput>
  }

  export type TeacherSubjectUpdateManyWithWhereWithoutClassArmInput = {
    where: TeacherSubjectScalarWhereInput
    data: XOR<TeacherSubjectUpdateManyMutationInput, TeacherSubjectUncheckedUpdateManyWithoutClassArmInput>
  }

  export type ClassTeacherUpsertWithWhereUniqueWithoutClassArmInput = {
    where: ClassTeacherWhereUniqueInput
    update: XOR<ClassTeacherUpdateWithoutClassArmInput, ClassTeacherUncheckedUpdateWithoutClassArmInput>
    create: XOR<ClassTeacherCreateWithoutClassArmInput, ClassTeacherUncheckedCreateWithoutClassArmInput>
  }

  export type ClassTeacherUpdateWithWhereUniqueWithoutClassArmInput = {
    where: ClassTeacherWhereUniqueInput
    data: XOR<ClassTeacherUpdateWithoutClassArmInput, ClassTeacherUncheckedUpdateWithoutClassArmInput>
  }

  export type ClassTeacherUpdateManyWithWhereWithoutClassArmInput = {
    where: ClassTeacherScalarWhereInput
    data: XOR<ClassTeacherUpdateManyMutationInput, ClassTeacherUncheckedUpdateManyWithoutClassArmInput>
  }

  export type ScoreCreateWithoutSubjectInput = {
    id?: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    session: AcademicSessionCreateNestedOneWithoutScoresInput
    student: StudentProfileCreateNestedOneWithoutScoresInput
    term: AcademicTermCreateNestedOneWithoutScoresInput
  }

  export type ScoreUncheckedCreateWithoutSubjectInput = {
    id?: string
    studentId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
    termId: string
  }

  export type ScoreCreateOrConnectWithoutSubjectInput = {
    where: ScoreWhereUniqueInput
    create: XOR<ScoreCreateWithoutSubjectInput, ScoreUncheckedCreateWithoutSubjectInput>
  }

  export type ScoreCreateManySubjectInputEnvelope = {
    data: ScoreCreateManySubjectInput | ScoreCreateManySubjectInput[]
    skipDuplicates?: boolean
  }

  export type TeacherSubjectCreateWithoutSubjectInput = {
    id?: string
    createdAt?: Date | string
    teacher: TeacherProfileCreateNestedOneWithoutSubjectAssignmentsInput
    class: ClassCreateNestedOneWithoutSubjectAssignmentsInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectAssignmentsInput
  }

  export type TeacherSubjectUncheckedCreateWithoutSubjectInput = {
    id?: string
    teacherId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type TeacherSubjectCreateOrConnectWithoutSubjectInput = {
    where: TeacherSubjectWhereUniqueInput
    create: XOR<TeacherSubjectCreateWithoutSubjectInput, TeacherSubjectUncheckedCreateWithoutSubjectInput>
  }

  export type TeacherSubjectCreateManySubjectInputEnvelope = {
    data: TeacherSubjectCreateManySubjectInput | TeacherSubjectCreateManySubjectInput[]
    skipDuplicates?: boolean
  }

  export type ClassCreateWithoutSubjectsInput = {
    id?: string
    name: string
    status?: string
    school: SchoolCreateNestedOneWithoutClassesInput
    students?: StudentProfileCreateNestedManyWithoutClassInput
    arms?: ClassArmCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassInput
  }

  export type ClassUncheckedCreateWithoutSubjectsInput = {
    id?: string
    name: string
    schoolId: string
    status?: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassInput
    arms?: ClassArmUncheckedCreateNestedManyWithoutClassInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassInput
  }

  export type ClassCreateOrConnectWithoutSubjectsInput = {
    where: ClassWhereUniqueInput
    create: XOR<ClassCreateWithoutSubjectsInput, ClassUncheckedCreateWithoutSubjectsInput>
  }

  export type ClassArmCreateWithoutSubjectsInput = {
    id?: string
    name: string
    class: ClassCreateNestedOneWithoutArmsInput
    students?: StudentProfileCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmUncheckedCreateWithoutSubjectsInput = {
    id?: string
    name: string
    classId: string
    students?: StudentProfileUncheckedCreateNestedManyWithoutClassArmInput
    subjectAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutClassArmInput
    classTeachers?: ClassTeacherUncheckedCreateNestedManyWithoutClassArmInput
  }

  export type ClassArmCreateOrConnectWithoutSubjectsInput = {
    where: ClassArmWhereUniqueInput
    create: XOR<ClassArmCreateWithoutSubjectsInput, ClassArmUncheckedCreateWithoutSubjectsInput>
  }

  export type ScoreUpsertWithWhereUniqueWithoutSubjectInput = {
    where: ScoreWhereUniqueInput
    update: XOR<ScoreUpdateWithoutSubjectInput, ScoreUncheckedUpdateWithoutSubjectInput>
    create: XOR<ScoreCreateWithoutSubjectInput, ScoreUncheckedCreateWithoutSubjectInput>
  }

  export type ScoreUpdateWithWhereUniqueWithoutSubjectInput = {
    where: ScoreWhereUniqueInput
    data: XOR<ScoreUpdateWithoutSubjectInput, ScoreUncheckedUpdateWithoutSubjectInput>
  }

  export type ScoreUpdateManyWithWhereWithoutSubjectInput = {
    where: ScoreScalarWhereInput
    data: XOR<ScoreUpdateManyMutationInput, ScoreUncheckedUpdateManyWithoutSubjectInput>
  }

  export type TeacherSubjectUpsertWithWhereUniqueWithoutSubjectInput = {
    where: TeacherSubjectWhereUniqueInput
    update: XOR<TeacherSubjectUpdateWithoutSubjectInput, TeacherSubjectUncheckedUpdateWithoutSubjectInput>
    create: XOR<TeacherSubjectCreateWithoutSubjectInput, TeacherSubjectUncheckedCreateWithoutSubjectInput>
  }

  export type TeacherSubjectUpdateWithWhereUniqueWithoutSubjectInput = {
    where: TeacherSubjectWhereUniqueInput
    data: XOR<TeacherSubjectUpdateWithoutSubjectInput, TeacherSubjectUncheckedUpdateWithoutSubjectInput>
  }

  export type TeacherSubjectUpdateManyWithWhereWithoutSubjectInput = {
    where: TeacherSubjectScalarWhereInput
    data: XOR<TeacherSubjectUpdateManyMutationInput, TeacherSubjectUncheckedUpdateManyWithoutSubjectInput>
  }

  export type ClassUpsertWithoutSubjectsInput = {
    update: XOR<ClassUpdateWithoutSubjectsInput, ClassUncheckedUpdateWithoutSubjectsInput>
    create: XOR<ClassCreateWithoutSubjectsInput, ClassUncheckedCreateWithoutSubjectsInput>
    where?: ClassWhereInput
  }

  export type ClassUpdateToOneWithWhereWithoutSubjectsInput = {
    where?: ClassWhereInput
    data: XOR<ClassUpdateWithoutSubjectsInput, ClassUncheckedUpdateWithoutSubjectsInput>
  }

  export type ClassUpdateWithoutSubjectsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    school?: SchoolUpdateOneRequiredWithoutClassesNestedInput
    students?: StudentProfileUpdateManyWithoutClassNestedInput
    arms?: ClassArmUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateWithoutSubjectsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    schoolId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassNestedInput
    arms?: ClassArmUncheckedUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassNestedInput
  }

  export type ClassArmUpsertWithoutSubjectsInput = {
    update: XOR<ClassArmUpdateWithoutSubjectsInput, ClassArmUncheckedUpdateWithoutSubjectsInput>
    create: XOR<ClassArmCreateWithoutSubjectsInput, ClassArmUncheckedCreateWithoutSubjectsInput>
    where?: ClassArmWhereInput
  }

  export type ClassArmUpdateToOneWithWhereWithoutSubjectsInput = {
    where?: ClassArmWhereInput
    data: XOR<ClassArmUpdateWithoutSubjectsInput, ClassArmUncheckedUpdateWithoutSubjectsInput>
  }

  export type ClassArmUpdateWithoutSubjectsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    class?: ClassUpdateOneRequiredWithoutArmsNestedInput
    students?: StudentProfileUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmUncheckedUpdateWithoutSubjectsInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassArmNestedInput
  }

  export type AcademicSessionCreateWithoutScoresInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    school: SchoolCreateNestedOneWithoutSessionsInput
    terms?: AcademicTermCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionUncheckedCreateWithoutScoresInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    createdAt?: Date | string
    updatedAt?: Date | string
    terms?: AcademicTermUncheckedCreateNestedManyWithoutSessionInput
  }

  export type AcademicSessionCreateOrConnectWithoutScoresInput = {
    where: AcademicSessionWhereUniqueInput
    create: XOR<AcademicSessionCreateWithoutScoresInput, AcademicSessionUncheckedCreateWithoutScoresInput>
  }

  export type StudentProfileCreateWithoutScoresInput = {
    id?: string
    admissionNumber: string
    status?: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
    class: ClassCreateNestedOneWithoutStudentsInput
    classArm?: ClassArmCreateNestedOneWithoutStudentsInput
    user: UserCreateNestedOneWithoutStudentProfileInput
  }

  export type StudentProfileUncheckedCreateWithoutScoresInput = {
    id?: string
    userId: string
    admissionNumber: string
    status?: string
    classId: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    classArmId?: string | null
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
  }

  export type StudentProfileCreateOrConnectWithoutScoresInput = {
    where: StudentProfileWhereUniqueInput
    create: XOR<StudentProfileCreateWithoutScoresInput, StudentProfileUncheckedCreateWithoutScoresInput>
  }

  export type SubjectCreateWithoutScoresInput = {
    id?: string
    name: string
    status?: string
    teacherAssignments?: TeacherSubjectCreateNestedManyWithoutSubjectInput
    class: ClassCreateNestedOneWithoutSubjectsInput
    classArm?: ClassArmCreateNestedOneWithoutSubjectsInput
  }

  export type SubjectUncheckedCreateWithoutScoresInput = {
    id?: string
    name: string
    classId: string
    classArmId?: string | null
    status?: string
    teacherAssignments?: TeacherSubjectUncheckedCreateNestedManyWithoutSubjectInput
  }

  export type SubjectCreateOrConnectWithoutScoresInput = {
    where: SubjectWhereUniqueInput
    create: XOR<SubjectCreateWithoutScoresInput, SubjectUncheckedCreateWithoutScoresInput>
  }

  export type AcademicTermCreateWithoutScoresInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    school: SchoolCreateNestedOneWithoutTermsInput
    session: AcademicSessionCreateNestedOneWithoutTermsInput
  }

  export type AcademicTermUncheckedCreateWithoutScoresInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    sessionId: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AcademicTermCreateOrConnectWithoutScoresInput = {
    where: AcademicTermWhereUniqueInput
    create: XOR<AcademicTermCreateWithoutScoresInput, AcademicTermUncheckedCreateWithoutScoresInput>
  }

  export type AcademicSessionUpsertWithoutScoresInput = {
    update: XOR<AcademicSessionUpdateWithoutScoresInput, AcademicSessionUncheckedUpdateWithoutScoresInput>
    create: XOR<AcademicSessionCreateWithoutScoresInput, AcademicSessionUncheckedCreateWithoutScoresInput>
    where?: AcademicSessionWhereInput
  }

  export type AcademicSessionUpdateToOneWithWhereWithoutScoresInput = {
    where?: AcademicSessionWhereInput
    data: XOR<AcademicSessionUpdateWithoutScoresInput, AcademicSessionUncheckedUpdateWithoutScoresInput>
  }

  export type AcademicSessionUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    school?: SchoolUpdateOneRequiredWithoutSessionsNestedInput
    terms?: AcademicTermUpdateManyWithoutSessionNestedInput
  }

  export type AcademicSessionUncheckedUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    terms?: AcademicTermUncheckedUpdateManyWithoutSessionNestedInput
  }

  export type StudentProfileUpsertWithoutScoresInput = {
    update: XOR<StudentProfileUpdateWithoutScoresInput, StudentProfileUncheckedUpdateWithoutScoresInput>
    create: XOR<StudentProfileCreateWithoutScoresInput, StudentProfileUncheckedCreateWithoutScoresInput>
    where?: StudentProfileWhereInput
  }

  export type StudentProfileUpdateToOneWithWhereWithoutScoresInput = {
    where?: StudentProfileWhereInput
    data: XOR<StudentProfileUpdateWithoutScoresInput, StudentProfileUncheckedUpdateWithoutScoresInput>
  }

  export type StudentProfileUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    class?: ClassUpdateOneRequiredWithoutStudentsNestedInput
    classArm?: ClassArmUpdateOneWithoutStudentsNestedInput
    user?: UserUpdateOneRequiredWithoutStudentProfileNestedInput
  }

  export type StudentProfileUncheckedUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type SubjectUpsertWithoutScoresInput = {
    update: XOR<SubjectUpdateWithoutScoresInput, SubjectUncheckedUpdateWithoutScoresInput>
    create: XOR<SubjectCreateWithoutScoresInput, SubjectUncheckedCreateWithoutScoresInput>
    where?: SubjectWhereInput
  }

  export type SubjectUpdateToOneWithWhereWithoutScoresInput = {
    where?: SubjectWhereInput
    data: XOR<SubjectUpdateWithoutScoresInput, SubjectUncheckedUpdateWithoutScoresInput>
  }

  export type SubjectUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    teacherAssignments?: TeacherSubjectUpdateManyWithoutSubjectNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectsNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectsNestedInput
  }

  export type SubjectUncheckedUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    teacherAssignments?: TeacherSubjectUncheckedUpdateManyWithoutSubjectNestedInput
  }

  export type AcademicTermUpsertWithoutScoresInput = {
    update: XOR<AcademicTermUpdateWithoutScoresInput, AcademicTermUncheckedUpdateWithoutScoresInput>
    create: XOR<AcademicTermCreateWithoutScoresInput, AcademicTermUncheckedCreateWithoutScoresInput>
    where?: AcademicTermWhereInput
  }

  export type AcademicTermUpdateToOneWithWhereWithoutScoresInput = {
    where?: AcademicTermWhereInput
    data: XOR<AcademicTermUpdateWithoutScoresInput, AcademicTermUncheckedUpdateWithoutScoresInput>
  }

  export type AcademicTermUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    school?: SchoolUpdateOneRequiredWithoutTermsNestedInput
    session?: AcademicSessionUpdateOneRequiredWithoutTermsNestedInput
  }

  export type AcademicTermUncheckedUpdateWithoutScoresInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    sessionId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AcademicSessionCreateManySchoolInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AcademicTermCreateManySchoolInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    sessionId: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type ClassCreateManySchoolInput = {
    id?: string
    name: string
    status?: string
  }

  export type UserCreateManySchoolInput = {
    id?: string
    name: string
    email: string
    hashedPassword: string
    role?: $Enums.Role
    mustChangePassword?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AcademicSessionUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    terms?: AcademicTermUpdateManyWithoutSessionNestedInput
    scores?: ScoreUpdateManyWithoutSessionNestedInput
  }

  export type AcademicSessionUncheckedUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    terms?: AcademicTermUncheckedUpdateManyWithoutSessionNestedInput
    scores?: ScoreUncheckedUpdateManyWithoutSessionNestedInput
  }

  export type AcademicSessionUncheckedUpdateManyWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AcademicTermUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    session?: AcademicSessionUpdateOneRequiredWithoutTermsNestedInput
    scores?: ScoreUpdateManyWithoutTermNestedInput
  }

  export type AcademicTermUncheckedUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    sessionId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    scores?: ScoreUncheckedUpdateManyWithoutTermNestedInput
  }

  export type AcademicTermUncheckedUpdateManyWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    sessionId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUpdateManyWithoutClassNestedInput
    arms?: ClassArmUpdateManyWithoutClassNestedInput
    subjects?: SubjectUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassNestedInput
    arms?: ClassArmUncheckedUpdateManyWithoutClassNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassNestedInput
  }

  export type ClassUncheckedUpdateManyWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
  }

  export type UserUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    studentProfile?: StudentProfileUpdateOneWithoutUserNestedInput
    teacherProfile?: TeacherProfileUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    studentProfile?: StudentProfileUncheckedUpdateOneWithoutUserNestedInput
    teacherProfile?: TeacherProfileUncheckedUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateManyWithoutSchoolInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    hashedPassword?: StringFieldUpdateOperationsInput | string
    role?: EnumRoleFieldUpdateOperationsInput | $Enums.Role
    mustChangePassword?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherSubjectCreateManyTeacherInput = {
    id?: string
    subjectId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type ClassTeacherCreateManyTeacherInput = {
    id?: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type TeacherSubjectUpdateWithoutTeacherInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    subject?: SubjectUpdateOneRequiredWithoutTeacherAssignmentsNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectAssignmentsNestedInput
  }

  export type TeacherSubjectUncheckedUpdateWithoutTeacherInput = {
    id?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutTeacherInput = {
    id?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherUpdateWithoutTeacherInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    class?: ClassUpdateOneRequiredWithoutClassTeachersNestedInput
    classArm?: ClassArmUpdateOneWithoutClassTeachersNestedInput
  }

  export type ClassTeacherUncheckedUpdateWithoutTeacherInput = {
    id?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherUncheckedUpdateManyWithoutTeacherInput = {
    id?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScoreCreateManyStudentInput = {
    id?: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
    termId: string
  }

  export type ScoreUpdateWithoutStudentInput = {
    id?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    session?: AcademicSessionUpdateOneRequiredWithoutScoresNestedInput
    subject?: SubjectUpdateOneRequiredWithoutScoresNestedInput
    term?: AcademicTermUpdateOneRequiredWithoutScoresNestedInput
  }

  export type ScoreUncheckedUpdateWithoutStudentInput = {
    id?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type ScoreUncheckedUpdateManyWithoutStudentInput = {
    id?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type AcademicTermCreateManySessionInput = {
    id?: string
    name: string
    startDate: Date | string
    endDate: Date | string
    isActive?: boolean
    schoolId: string
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type ScoreCreateManySessionInput = {
    id?: string
    studentId: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    termId: string
  }

  export type AcademicTermUpdateWithoutSessionInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    school?: SchoolUpdateOneRequiredWithoutTermsNestedInput
    scores?: ScoreUpdateManyWithoutTermNestedInput
  }

  export type AcademicTermUncheckedUpdateWithoutSessionInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    scores?: ScoreUncheckedUpdateManyWithoutTermNestedInput
  }

  export type AcademicTermUncheckedUpdateManyWithoutSessionInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    startDate?: DateTimeFieldUpdateOperationsInput | Date | string
    endDate?: DateTimeFieldUpdateOperationsInput | Date | string
    isActive?: BoolFieldUpdateOperationsInput | boolean
    schoolId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScoreUpdateWithoutSessionInput = {
    id?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    student?: StudentProfileUpdateOneRequiredWithoutScoresNestedInput
    subject?: SubjectUpdateOneRequiredWithoutScoresNestedInput
    term?: AcademicTermUpdateOneRequiredWithoutScoresNestedInput
  }

  export type ScoreUncheckedUpdateWithoutSessionInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type ScoreUncheckedUpdateManyWithoutSessionInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type ScoreCreateManyTermInput = {
    id?: string
    studentId: string
    subjectId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
  }

  export type ScoreUpdateWithoutTermInput = {
    id?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    session?: AcademicSessionUpdateOneRequiredWithoutScoresNestedInput
    student?: StudentProfileUpdateOneRequiredWithoutScoresNestedInput
    subject?: SubjectUpdateOneRequiredWithoutScoresNestedInput
  }

  export type ScoreUncheckedUpdateWithoutTermInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
  }

  export type ScoreUncheckedUpdateManyWithoutTermInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
  }

  export type StudentProfileCreateManyClassInput = {
    id?: string
    userId: string
    admissionNumber: string
    status?: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    classArmId?: string | null
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
  }

  export type ClassArmCreateManyClassInput = {
    id?: string
    name: string
  }

  export type SubjectCreateManyClassInput = {
    id?: string
    name: string
    classArmId?: string | null
    status?: string
  }

  export type TeacherSubjectCreateManyClassInput = {
    id?: string
    teacherId: string
    subjectId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type ClassTeacherCreateManyClassInput = {
    id?: string
    teacherId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type StudentProfileUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUpdateManyWithoutStudentNestedInput
    classArm?: ClassArmUpdateOneWithoutStudentsNestedInput
    user?: UserUpdateOneRequiredWithoutStudentProfileNestedInput
  }

  export type StudentProfileUncheckedUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUncheckedUpdateManyWithoutStudentNestedInput
  }

  export type StudentProfileUncheckedUpdateManyWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type ClassArmUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmUncheckedUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    students?: StudentProfileUncheckedUpdateManyWithoutClassArmNestedInput
    subjects?: SubjectUncheckedUpdateManyWithoutClassArmNestedInput
    subjectAssignments?: TeacherSubjectUncheckedUpdateManyWithoutClassArmNestedInput
    classTeachers?: ClassTeacherUncheckedUpdateManyWithoutClassArmNestedInput
  }

  export type ClassArmUncheckedUpdateManyWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
  }

  export type SubjectUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUpdateManyWithoutSubjectNestedInput
    teacherAssignments?: TeacherSubjectUpdateManyWithoutSubjectNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectsNestedInput
  }

  export type SubjectUncheckedUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUncheckedUpdateManyWithoutSubjectNestedInput
    teacherAssignments?: TeacherSubjectUncheckedUpdateManyWithoutSubjectNestedInput
  }

  export type SubjectUncheckedUpdateManyWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
  }

  export type TeacherSubjectUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacher?: TeacherProfileUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
    subject?: SubjectUpdateOneRequiredWithoutTeacherAssignmentsNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectAssignmentsNestedInput
  }

  export type TeacherSubjectUncheckedUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacher?: TeacherProfileUpdateOneRequiredWithoutClassTeacherRolesNestedInput
    classArm?: ClassArmUpdateOneWithoutClassTeachersNestedInput
  }

  export type ClassTeacherUncheckedUpdateWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherUncheckedUpdateManyWithoutClassInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type StudentProfileCreateManyClassArmInput = {
    id?: string
    userId: string
    admissionNumber: string
    status?: string
    classId: string
    firstName: string
    lastName: string
    middleName?: string | null
    gender: string
    dateOfBirth: Date | string
    enrollmentDate?: Date | string
    parentName: string
    parentPhone: string
    parentEmail?: string | null
    parentAddress?: string | null
    passportPhoto?: string | null
  }

  export type SubjectCreateManyClassArmInput = {
    id?: string
    name: string
    classId: string
    status?: string
  }

  export type TeacherSubjectCreateManyClassArmInput = {
    id?: string
    teacherId: string
    subjectId: string
    classId: string
    createdAt?: Date | string
  }

  export type ClassTeacherCreateManyClassArmInput = {
    id?: string
    teacherId: string
    classId: string
    createdAt?: Date | string
  }

  export type StudentProfileUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUpdateManyWithoutStudentNestedInput
    class?: ClassUpdateOneRequiredWithoutStudentsNestedInput
    user?: UserUpdateOneRequiredWithoutStudentProfileNestedInput
  }

  export type StudentProfileUncheckedUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
    scores?: ScoreUncheckedUpdateManyWithoutStudentNestedInput
  }

  export type StudentProfileUncheckedUpdateManyWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: StringFieldUpdateOperationsInput | string
    admissionNumber?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    firstName?: StringFieldUpdateOperationsInput | string
    lastName?: StringFieldUpdateOperationsInput | string
    middleName?: NullableStringFieldUpdateOperationsInput | string | null
    gender?: StringFieldUpdateOperationsInput | string
    dateOfBirth?: DateTimeFieldUpdateOperationsInput | Date | string
    enrollmentDate?: DateTimeFieldUpdateOperationsInput | Date | string
    parentName?: StringFieldUpdateOperationsInput | string
    parentPhone?: StringFieldUpdateOperationsInput | string
    parentEmail?: NullableStringFieldUpdateOperationsInput | string | null
    parentAddress?: NullableStringFieldUpdateOperationsInput | string | null
    passportPhoto?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type SubjectUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUpdateManyWithoutSubjectNestedInput
    teacherAssignments?: TeacherSubjectUpdateManyWithoutSubjectNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectsNestedInput
  }

  export type SubjectUncheckedUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    scores?: ScoreUncheckedUpdateManyWithoutSubjectNestedInput
    teacherAssignments?: TeacherSubjectUncheckedUpdateManyWithoutSubjectNestedInput
  }

  export type SubjectUncheckedUpdateManyWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
  }

  export type TeacherSubjectUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacher?: TeacherProfileUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
    subject?: SubjectUpdateOneRequiredWithoutTeacherAssignmentsNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
  }

  export type TeacherSubjectUncheckedUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    subjectId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacher?: TeacherProfileUpdateOneRequiredWithoutClassTeacherRolesNestedInput
    class?: ClassUpdateOneRequiredWithoutClassTeachersNestedInput
  }

  export type ClassTeacherUncheckedUpdateWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ClassTeacherUncheckedUpdateManyWithoutClassArmInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScoreCreateManySubjectInput = {
    id?: string
    studentId: string
    caScore?: number | null
    examScore?: number | null
    totalScore?: number | null
    createdAt?: Date | string
    updatedAt?: Date | string
    sessionId: string
    termId: string
  }

  export type TeacherSubjectCreateManySubjectInput = {
    id?: string
    teacherId: string
    classId: string
    classArmId?: string | null
    createdAt?: Date | string
  }

  export type ScoreUpdateWithoutSubjectInput = {
    id?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    session?: AcademicSessionUpdateOneRequiredWithoutScoresNestedInput
    student?: StudentProfileUpdateOneRequiredWithoutScoresNestedInput
    term?: AcademicTermUpdateOneRequiredWithoutScoresNestedInput
  }

  export type ScoreUncheckedUpdateWithoutSubjectInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type ScoreUncheckedUpdateManyWithoutSubjectInput = {
    id?: StringFieldUpdateOperationsInput | string
    studentId?: StringFieldUpdateOperationsInput | string
    caScore?: NullableFloatFieldUpdateOperationsInput | number | null
    examScore?: NullableFloatFieldUpdateOperationsInput | number | null
    totalScore?: NullableFloatFieldUpdateOperationsInput | number | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    sessionId?: StringFieldUpdateOperationsInput | string
    termId?: StringFieldUpdateOperationsInput | string
  }

  export type TeacherSubjectUpdateWithoutSubjectInput = {
    id?: StringFieldUpdateOperationsInput | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    teacher?: TeacherProfileUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
    class?: ClassUpdateOneRequiredWithoutSubjectAssignmentsNestedInput
    classArm?: ClassArmUpdateOneWithoutSubjectAssignmentsNestedInput
  }

  export type TeacherSubjectUncheckedUpdateWithoutSubjectInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TeacherSubjectUncheckedUpdateManyWithoutSubjectInput = {
    id?: StringFieldUpdateOperationsInput | string
    teacherId?: StringFieldUpdateOperationsInput | string
    classId?: StringFieldUpdateOperationsInput | string
    classArmId?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }



  /**
   * Batch Payload for updateMany & deleteMany & createMany
   */

  export type BatchPayload = {
    count: number
  }

  /**
   * DMMF
   */
  export const dmmf: runtime.BaseDMMF
}