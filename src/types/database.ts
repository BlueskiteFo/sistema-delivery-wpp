export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      bot_bienvenidas: {
        Row: {
          created_at: string
          telefono: string
          ultima_enviada_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          telefono: string
          ultima_enviada_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          telefono?: string
          ultima_enviada_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      categorias: {
        Row: {
          activo: boolean | null
          created_at: string | null
          id: string
          nombre: string
          orden: number | null
          slug: string
        }
        Insert: {
          activo?: boolean | null
          created_at?: string | null
          id?: string
          nombre: string
          orden?: number | null
          slug: string
        }
        Update: {
          activo?: boolean | null
          created_at?: string | null
          id?: string
          nombre?: string
          orden?: number | null
          slug?: string
        }
        Relationships: []
      }
      clientes: {
        Row: {
          apellidos: string
          consentimiento_at: string | null
          consentimiento_datos: boolean
          created_at: string
          dni: string
          fecha_nacimiento: string | null
          id: string
          nombre: string
          telefono: string
          updated_at: string
        }
        Insert: {
          apellidos: string
          consentimiento_at?: string | null
          consentimiento_datos?: boolean
          created_at?: string
          dni: string
          fecha_nacimiento?: string | null
          id?: string
          nombre: string
          telefono: string
          updated_at?: string
        }
        Update: {
          apellidos?: string
          consentimiento_at?: string | null
          consentimiento_datos?: boolean
          created_at?: string
          dni?: string
          fecha_nacimiento?: string | null
          id?: string
          nombre?: string
          telefono?: string
          updated_at?: string
        }
        Relationships: []
      }
      config: {
        Row: {
          clave: string
          descripcion: string | null
          updated_at: string | null
          valor: string
        }
        Insert: {
          clave: string
          descripcion?: string | null
          updated_at?: string | null
          valor: string
        }
        Update: {
          clave?: string
          descripcion?: string | null
          updated_at?: string | null
          valor?: string
        }
        Relationships: []
      }
      direcciones: {
        Row: {
          cliente_id: string
          created_at: string
          direccion: string
          es_default: boolean
          id: string
          lat: number | null
          lng: number | null
          updated_at: string
        }
        Insert: {
          cliente_id: string
          created_at?: string
          direccion: string
          es_default?: boolean
          id?: string
          lat?: number | null
          lng?: number | null
          updated_at?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          direccion?: string
          es_default?: boolean
          id?: string
          lat?: number | null
          lng?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "direcciones_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      items_pedido: {
        Row: {
          cantidad: number
          cantidad_disponible: number | null
          id: string
          nombre_producto: string
          pedido_id: string
          precio_unitario: number
          producto_id: string | null
        }
        Insert: {
          cantidad: number
          cantidad_disponible?: number | null
          id?: string
          nombre_producto: string
          pedido_id: string
          precio_unitario: number
          producto_id?: string | null
        }
        Update: {
          cantidad?: number
          cantidad_disponible?: number | null
          id?: string
          nombre_producto?: string
          pedido_id?: string
          precio_unitario?: number
          producto_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "items_pedido_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_pedido_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      motorizados: {
        Row: {
          activo: boolean
          created_at: string | null
          id: string
          nombre: string
          tarifa: number | null
          telefono: string
        }
        Insert: {
          activo?: boolean
          created_at?: string | null
          id?: string
          nombre: string
          tarifa?: number | null
          telefono: string
        }
        Update: {
          activo?: boolean
          created_at?: string | null
          id?: string
          nombre?: string
          tarifa?: number | null
          telefono?: string
        }
        Relationships: []
      }
      otp_codigos: {
        Row: {
          cliente_id: string | null
          codigo_hash: string
          created_at: string
          expira_at: string
          id: string
          intentos: number
          telefono: string
          usado_at: string | null
        }
        Insert: {
          cliente_id?: string | null
          codigo_hash: string
          created_at?: string
          expira_at: string
          id?: string
          intentos?: number
          telefono: string
          usado_at?: string | null
        }
        Update: {
          cliente_id?: string | null
          codigo_hash?: string
          created_at?: string
          expira_at?: string
          id?: string
          intentos?: number
          telefono?: string
          usado_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "otp_codigos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          cancelado_at: string | null
          cliente_direccion: string
          cliente_id: string | null
          cliente_nombre: string
          cliente_nombre_normalizado: string | null
          cliente_telefono: string
          comprobante_recibido_at: string | null
          comprobante_url: string | null
          costo_delivery: number
          created_at: string | null
          culqi_charge_id: string | null
          entregado_at: string | null
          esperando_pago_at: string | null
          estado: string
          id: string
          idempotency_key: string | null
          lat: number | null
          lng: number | null
          mensaje_stock: string | null
          metodo_pago: string
          motivo_cancelacion: string | null
          motorizado_id: string | null
          notas: string | null
          pendiente_at: string | null
          problema_stock_at: string | null
          subtotal: number
          total: number
        }
        Insert: {
          cancelado_at?: string | null
          cliente_direccion: string
          cliente_id?: string | null
          cliente_nombre: string
          cliente_nombre_normalizado?: string | null
          cliente_telefono: string
          comprobante_recibido_at?: string | null
          comprobante_url?: string | null
          costo_delivery?: number
          created_at?: string | null
          culqi_charge_id?: string | null
          entregado_at?: string | null
          esperando_pago_at?: string | null
          estado?: string
          id?: string
          idempotency_key?: string | null
          lat?: number | null
          lng?: number | null
          mensaje_stock?: string | null
          metodo_pago: string
          motivo_cancelacion?: string | null
          motorizado_id?: string | null
          notas?: string | null
          pendiente_at?: string | null
          problema_stock_at?: string | null
          subtotal: number
          total: number
        }
        Update: {
          cancelado_at?: string | null
          cliente_direccion?: string
          cliente_id?: string | null
          cliente_nombre?: string
          cliente_nombre_normalizado?: string | null
          cliente_telefono?: string
          comprobante_recibido_at?: string | null
          comprobante_url?: string | null
          costo_delivery?: number
          created_at?: string | null
          culqi_charge_id?: string | null
          entregado_at?: string | null
          esperando_pago_at?: string | null
          estado?: string
          id?: string
          idempotency_key?: string | null
          lat?: number | null
          lng?: number | null
          mensaje_stock?: string | null
          metodo_pago?: string
          motivo_cancelacion?: string | null
          motorizado_id?: string | null
          notas?: string | null
          pendiente_at?: string | null
          problema_stock_at?: string | null
          subtotal?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_motorizado_id_fkey"
            columns: ["motorizado_id"]
            isOneToOne: false
            referencedRelation: "motorizados"
            referencedColumns: ["id"]
          },
        ]
      }
      productos: {
        Row: {
          activo: boolean | null
          categoria_id: string | null
          created_at: string | null
          descripcion: string | null
          id: string
          imagen_url: string | null
          nombre: string
          precio: number
          stock: number
          updated_at: string | null
          visible: boolean
        }
        Insert: {
          activo?: boolean | null
          categoria_id?: string | null
          created_at?: string | null
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          nombre: string
          precio: number
          stock?: number
          updated_at?: string | null
          visible?: boolean
        }
        Update: {
          activo?: boolean | null
          categoria_id?: string | null
          created_at?: string | null
          descripcion?: string | null
          id?: string
          imagen_url?: string | null
          nombre?: string
          precio?: number
          stock?: number
          updated_at?: string | null
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "productos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      zonas_delivery: {
        Row: {
          activo: boolean | null
          created_at: string | null
          id: string
          label: string
          precio: number
          radio_max_km: number
          radio_min_km: number
        }
        Insert: {
          activo?: boolean | null
          created_at?: string | null
          id?: string
          label: string
          precio: number
          radio_max_km: number
          radio_min_km?: number
        }
        Update: {
          activo?: boolean | null
          created_at?: string | null
          id?: string
          label?: string
          precio?: number
          radio_max_km?: number
          radio_min_km?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      incrementar_otp_intentos: { Args: { p_id: string }; Returns: number }
      marcar_otp_usado: { Args: { p_id: string }; Returns: boolean }
      unaccent: { Args: { "": string }; Returns: string }
      unaccent_immutable: { Args: { "": string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
