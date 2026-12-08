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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          admin_user_id: string
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          operation: string
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          operation: string
          record_id?: string | null
          table_name: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          operation?: string
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      allowed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          used_at?: string | null
        }
        Relationships: []
      }
      base_products: {
        Row: {
          created_at: string
          current_stock: number
          id: string
          price_per_unit: number | null
          product_name: string
          red_threshold: number
          stock_group_id: string | null
          unit: string
          updated_at: string
          user_id: string
          yellow_threshold: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_stock?: number
          id?: string
          price_per_unit?: number | null
          product_name: string
          red_threshold: number
          stock_group_id?: string | null
          unit: string
          updated_at?: string
          user_id: string
          yellow_threshold: number
        }
        Update: {
          created_at?: string
          current_stock?: number
          id?: string
          price_per_unit?: number | null
          product_name?: string
          red_threshold?: number
          stock_group_id?: string | null
          unit?: string
          updated_at?: string
          user_id?: string
          yellow_threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "base_products_stock_group_id_fkey"
            columns: ["stock_group_id"]
            isOneToOne: false
            referencedRelation: "stock_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          created_at: string
          edited_total_gross: number | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          line_items: NonNullable<Json>
          page_count: number
          supplier_name: string | null
          total_gross: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edited_total_gross?: number | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: NonNullable<Json>
          page_count?: number
          supplier_name?: string | null
          total_gross?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          edited_total_gross?: number | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: NonNullable<Json>
          page_count?: number
          supplier_name?: string | null
          total_gross?: number | null
          user_id?: string
        }
        Relationships: []
      }
      product_aliases: {
        Row: {
          base_product_id: string
          created_at: string
          id: string
          invoice_name: string
          normalized_name: string
          supplier_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_product_id: string
          created_at?: string
          id?: string
          invoice_name: string
          normalized_name: string
          supplier_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          base_product_id?: string
          created_at?: string
          id?: string
          invoice_name?: string
          normalized_name?: string
          supplier_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_aliases_base_product_id_fkey"
            columns: ["base_product_id"]
            isOneToOne: false
            referencedRelation: "base_products"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_usages: {
        Row: {
          cost_purpose: string | null
          created_at: string
          id: string
          matched_product: string | null
          note: string | null
          product_base: string
          product_variant: string | null
          quantity_numeric: number | null
          quantity_used: string
          total_cost: number | null
          unit_price: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_purpose?: string | null
          created_at?: string
          id?: string
          matched_product?: string | null
          note?: string | null
          product_base: string
          product_variant?: string | null
          quantity_numeric?: number | null
          quantity_used: string
          total_cost?: number | null
          unit_price?: number | null
          user_id: string
        }
        Update: {
          cost_purpose?: string | null
          created_at?: string
          id?: string
          matched_product?: string | null
          note?: string | null
          product_base?: string
          product_variant?: string | null
          quantity_numeric?: number | null
          quantity_used?: string
          total_cost?: number | null
          unit_price?: number | null
          user_id?: string
        }
        Relationships: []
      }
      stock_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          red_threshold: number
          unit: string
          updated_at: string
          user_id: string
          yellow_threshold: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          red_threshold: number
          unit: string
          updated_at?: string
          user_id: string
          yellow_threshold: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          red_threshold?: number
          unit?: string
          updated_at?: string
          user_id?: string
          yellow_threshold?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_email_allowed: {
        Args: { check_email: string }
        Returns: {
          is_allowed: boolean
          is_used: boolean
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_email_used: { Args: { used_email: string }; Returns: undefined }
      normalize_product_name: { Args: { name: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
