export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      crm_profiles: {
        Row: {
          id: string;
          user_id: string;
          email: string;
          full_name: string;
          role: 'admin' | 'agent';
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          email: string;
          full_name: string;
          role?: 'admin' | 'agent';
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          email?: string;
          full_name?: string;
          role?: 'admin' | 'agent';
          created_at?: string;
        };
        Relationships: [];
      };
      crm_customers: {
        Row: {
          id: string;
          name: string;
          company: string;
          email: string;
          phone: string;
          status: 'lead' | 'active' | 'inactive';
          deal_value: number;
          owner_id: string;
          owner_name: string;
          notes: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          company: string;
          email: string;
          phone?: string;
          status?: 'lead' | 'active' | 'inactive';
          deal_value?: number;
          owner_id?: string;
          owner_name?: string;
          notes?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          company?: string;
          email?: string;
          phone?: string;
          status?: 'lead' | 'active' | 'inactive';
          deal_value?: number;
          owner_id?: string;
          owner_name?: string;
          notes?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      crm_deals: {
        Row: {
          id: string;
          customer_id: string;
          title: string;
          value: number;
          stage: 'prospecting' | 'qualified' | 'proposal' | 'won' | 'lost';
          owner_id: string;
          owner_name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          title: string;
          value?: number;
          stage?: 'prospecting' | 'qualified' | 'proposal' | 'won' | 'lost';
          owner_id?: string;
          owner_name?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          title?: string;
          value?: number;
          stage?: 'prospecting' | 'qualified' | 'proposal' | 'won' | 'lost';
          owner_id?: string;
          owner_name?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'crm_deals_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'crm_customers';
            referencedColumns: ['id'];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}
